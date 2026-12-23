// Use the same Lean CLI and module setup for precompilation and live browser checks.
// Only public imports are needed. The module system avoids private IDE artifacts.
export const root = '/lean/lib/lean'
export const publicSuffixes = ['.olean', '.ir.sig', '.ir']

export async function runLean(createLean, wasm, files, name, source, build = false) {
  const diagnostics = []
  function log(line) {
    try {
      const message = JSON.parse(line)
      if (message.severity) diagnostics.push(message)
    } catch {
      if (line.trim()) diagnostics.push({severity: 'output', data: line})
    }
  }
  const lean = await createLean({
    noInitialRun: true,
    noExitRuntime: build,
    instantiateWasm(imports, ready) { ready(new WebAssembly.Instance(wasm, imports), wasm) },
    print: log, printErr: log
  })
  const {FS} = lean
  FS.mkdirTree('/lean/bin')
  FS.mkdirTree('/work')
  if (typeof process !== 'undefined') FS.mkdirTree(process.cwd())
  lean.ENV.LEAN_PATH = root
  const importArts = {}
  for (const [file, data] of files) {
    const path = root + '/' + file
    FS.mkdirTree(path.slice(0, path.lastIndexOf('/')))
    FS.writeFile(path, data, {canOwn: true})
    if (file.endsWith('.olean')) {
      const base = path.slice(0, -6)
      importArts[file.slice(0, -6).replaceAll('/', '.')] =
        [[base + '.olean'], [base + '.ir.sig', base + '.ir']]
    }
  }
  FS.writeFile('/work/setup.json', JSON.stringify({
    name, isModule: true, importArts, dynlibs: [], plugins: [], options: {}
  }))
  const base = '/work/' + name.replaceAll('.', '/')
  FS.mkdirTree(base.slice(0, base.lastIndexOf('/')))
  FS.writeFile(base + '.lean', source)
  const args = ['-j1', '-R', '/work', '--json', '--setup=/work/setup.json']
  if (build) args.push('-o', base + '.olean')
  const opened = new Set()
  if (build) {
    // Trace actual file reads, then ship just the transitive module closure.
    const open = FS.open
    FS.open = function(path, ...args) {
      if (typeof path === 'string' && path.startsWith(root + '/')) opened.add(path.slice(root.length + 1))
      return open.call(this, path, ...args)
    }
  }
  const code = lean.callMain([...args, base + '.lean'])
  const artifacts = new Map()
  if (code === 0 && build) {
    for (const suffix of [...publicSuffixes, '.olean.server', '.olean.private']) {
      artifacts.set(name.replaceAll('.', '/') + suffix, FS.readFile(base + suffix))
    }
  }
  return {code, diagnostics, opened, artifacts}
}

export function checkSource(query, auto) {
  const audit = auto ? '' : '\n#print axioms verdict'
  return 'module\nprelude\n' + query + audit + '\n#eval Lean.versionString\n'
}

export function verdict({code, diagnostics}, auto) {
  const errors = diagnostics.filter(d => d.severity !== 'information')
  if (code !== 0 || errors.length) {
    throw new Error(errors.map(d => d.data).join('\n') || 'Lean exited without checking the theorem.')
  }
  const report = diagnostics.map(d => d.data)
  if (!report.includes('"4.36.0"')) throw new Error('Unexpected Lean version.')
  const matches = report.map(s =>
    /^'_private\.Demo\.0\.(?:query\d+\.)?(xWins|oWins|draw|verdict)' depends on axioms: \[([^\]]+)\]$/.exec(s)
  ).filter(Boolean)
  if (matches.length !== 1 || auto === (matches[0][1] === 'verdict')) {
    throw new Error('Missing or ambiguous theorem report.')
  }
  const [, result, names] = matches[0]
  const axioms = names.split(', ')
  if (!axioms.every(a => ['propext', 'Classical.choice', 'Quot.sound'].includes(a))) {
    throw new Error('Unexpected axiom dependency.')
  }
  return {result, axioms}
}
