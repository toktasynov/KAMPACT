import { createServer } from 'node:http'
import { operation } from './operations.mjs'
import { builtFrontend } from './frontend.mjs'
import { connect } from './config.mjs'
import { RequestError } from './input.mjs'

const {auth,db,config}=connect()
const frontend=await builtFrontend()
async function body(req,max=1500000) {
  if (req.headers['content-type']?.split(';')[0]!=='application/json') throw new RequestError(415,'Ожидается JSON.')
  const chunks=[]
  let size=0
  for await (const chunk of req) {
    size+=chunk.length
    if (size>max) throw new RequestError(413,'Слишком большой запрос.')
    chunks.push(chunk)
  }
  try {return JSON.parse(Buffer.concat(chunks).toString())} catch {throw new RequestError(400,'Не удалось прочитать запрос.')}
}
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  const json=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}
  try {
    const path=req.url
    if (!path.startsWith('/api/')) {if(frontend(req,res)) return;throw new RequestError(404,'Страница недоступна.')}
    if (req.method==='GET' && path==='/api/config') return json(config)
    const bearer=/^Bearer (\S+)$/.exec(req.headers.authorization || '')
    let token
    if (bearer) try {token=await auth.verifyIdToken(bearer[1],true)} catch(e) {
      if (!String(e.code).startsWith('auth/')) throw e
    }
    if (!token) throw new RequestError(401,'Войдите в аккаунт ещё раз.')
    if (!token.email_verified || (token.invitedEmail && token.email!==token.invitedEmail)) throw new RequestError(403,'Подтвердите адрес электронной почты.')
    const input=req.method==='POST' ? await body(req,path==='/api/personal'?7*1024*1024:1500000) : undefined
    const result=await operation(db,token.uid,req.method,path,input)
    if(result.file) {
      res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(result.file.name)})
      return res.end(result.file.bytes)
    }
    return json(result.json)
  } catch(e) {
    if (!(e instanceof RequestError)) console.error('Ошибка API:',e.code ?? e.name,e.message)
    json({error:e instanceof RequestError ? e.message : 'Сервис временно недоступен. Повторите запрос.'},e instanceof RequestError?e.status:503)
  }
}).listen(4782,'127.0.0.1',()=>console.log('KAMPACT API http://127.0.0.1:4782 ('+config.projectId+')'))
