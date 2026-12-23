import {build} from 'esbuild'
import {readFileSync, writeFileSync} from 'node:fs'
export async function bundle() {
  const result = await build({absWorkingDir: process.cwd(), entryPoints: ['editor.mjs'], outfile: 'dist/editor.mjs',
    minify: true, bundle: true, format: 'esm', metafile: true, target: 'es2022'})
  const packages = new Set(Object.keys(result.metafile.inputs)
    .map(path => path.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]).filter(Boolean))
  const licenses = [...packages].map(folder =>
    folder.slice('node_modules/'.length) + '\n' + readFileSync(folder + '/LICENSE', 'utf8'))
  writeFileSync('dist/licenses/Editor.txt', licenses.join('\n\n'))
}
