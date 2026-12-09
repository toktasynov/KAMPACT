import { defineConfig } from 'vite'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import react from '@vitejs/plugin-react'

export default defineConfig(({mode}) => ({
  server: mode === 'cloud' ? { proxy: { '/api': 'http://127.0.0.1:4782' } } : undefined,
  plugins: [react(),{name:'offline-demo',apply:'build',generateBundle(_,bundle){
    if(mode!=='spark')return
    // Only preload the offline demo. Account-only modules load on entry to /account.
    const assets=new Set<string>()
    function collect(name:string) {
      if(assets.has(name))return
      const output=bundle[name]
      if(!output)return
      assets.add(name)
      if(output.type==='chunk')output.imports.forEach(collect)
    }
    for(const output of Object.values(bundle)){
      if((output.type==='chunk' && output.isEntry) || output.fileName.endsWith('.css'))collect(output.fileName)
    }
    const paths=[...assets].filter(name=>name.startsWith('assets/')).sort().map(name=>'/'+name)
    const hash=createHash('sha256').update(JSON.stringify(paths)).update(readFileSync('index.html'))
    function hashPublic(folder:string) {
      for(const entry of readdirSync(folder,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
        const name=folder+'/'+entry.name
        if(entry.isDirectory())hashPublic(name)
        else if(entry.isFile())hash.update(name).update(readFileSync(name))
      }
    }
    hashPublic('public')
    const version=hash.digest('hex').slice(0,16)
    this.emitFile({type:'asset',fileName:'sw.js',source:readFileSync('public/sw.js','utf8')
      .replace("'BUILD_VERSION'",JSON.stringify(version)).replace('/* BUILD_ASSETS */',paths.map(asset=>JSON.stringify(asset)).join(','))})
  }}],
}))
