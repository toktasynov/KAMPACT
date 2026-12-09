import { readdir } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, extname } from 'node:path'

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'}
export async function builtFrontend() {
  const root=fileURLToPath(new URL('../dist-cloud/',import.meta.url)),files=new Map()
  async function index(dir,prefix) {
    for (const entry of await readdir(dir,{withFileTypes:true})) {
      const path=join(dir,entry.name),url=prefix+'/'+entry.name
      if(entry.isDirectory()) await index(path,url)
      else if(entry.isFile() && types[extname(path)]) files.set(url,path)
    }
  }
  try {await index(root,'')} catch(e){if(e.code!=='ENOENT')throw e}
  return (req,res)=>{
    const url=req.url.split('?')[0]
    const file=files.get(url==='/'?'/index.html':url)
    if (!file || !['GET','HEAD'].includes(req.method)) return false
    res.writeHead(200,{'Content-Type':types[extname(file)],'Cache-Control':url.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'})
    if(req.method==='HEAD')res.end()
    else createReadStream(file).on('error',()=>res.destroy()).pipe(res)
    return true
  }
}
