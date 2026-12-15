import {build} from 'esbuild'
import {mkdirSync,copyFileSync} from 'node:fs'
import {execSync} from 'node:child_process'
mkdirSync('dist/bin',{recursive:true})
for (const a of ['agent-browser','agent-desktop']) copyFileSync('node_modules/'+a+'/bin/'+a+'-win32-x64.exe','dist/bin/'+a+'.exe')
for(const entry of ['main','preload','ui']){
 const ui=entry==='ui'
 await build({entryPoints:['apps/desktop/'+entry+(ui?'.tsx':'.ts')],bundle:true,platform:ui?'browser':'node',external:['electron'],outfile:'dist/'+entry+(ui?'.js':'.cjs'),jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})
}
execSync('node_modules\\.bin\\tailwindcss.cmd -i apps/desktop/style.css -o dist/style.css --minify')
copyFileSync('apps/desktop/index.html','dist/index.html')
