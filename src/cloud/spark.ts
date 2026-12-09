import { Bytes, doc, getDocFromServer, onSnapshot, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore'
import type { User } from 'firebase/auth'

const chunkSize=196608
type Scope={campus:string;role:string}
const scopes=new WeakMap<User,Scope>()
const failure=(status:number,error:string)=>new Response(JSON.stringify({error}),{status})
export async function dispatch(db:Firestore,user:User,path:string,init?:RequestInit):Promise<Response> {
  if(!user.emailVerified) return failure(403,'Подтвердите электронную почту.')
  let scope=scopes.get(user)
  if(path==='/api/session')scope={campus:'',role:''}
  if(!scope)return failure(403,'Сначала обновите доступ к кампусу.')
  const authTime=Number((await user.getIdTokenResult()).claims.auth_time)
  const ref=doc(db,'campusRequests',crypto.randomUUID())
  const bytes=new TextEncoder().encode(typeof init?.body==='string'?init.body:'')
  const parts=bytes.length>24576?Math.ceil(bytes.length/chunkSize):0
  const batch=writeBatch(db)
  for(let n=0;n<parts;n++)batch.set(doc(ref,'input',String(n)),{bytes:Bytes.fromUint8Array(bytes.subarray(n*chunkSize,(n+1)*chunkSize))})
  batch.set(ref,{uid:user.uid,authTime,...scope,path,method:init?.method || 'GET',created:serverTimestamp(),state:'pending',parts,
    body:Bytes.fromUint8Array(parts?new Uint8Array():bytes)})
  try {
    let timer:number|undefined
    try {
      await Promise.race([batch.commit(),new Promise<never>((_,reject)=>{
        timer=window.setTimeout(()=>reject(Error('Нет подтверждения от базы. Проверьте интернет. Перед повтором проверьте состояние идеи.')),15000)
      })])
    } finally {clearTimeout(timer)}
    const reply=await new Promise<Record<string,unknown>>((resolve,reject)=>{
      const timeout=window.setTimeout(()=>{stop();reject(Error('Обработчик кампуса недоступен. Дождитесь восстановления связи и обновите страницу, чтобы проверить результат.'))},45000)
      const stop=onSnapshot(ref,snap=>{
        const data=snap.data()
        if(data?.state==='done'){clearTimeout(timeout);stop();resolve(data)}
      },e=>{clearTimeout(timeout);reject(e)})
    })
    const count=Number(reply.partsOut)
    const payload=count?await Promise.all(Array.from({length:count},async(_,n)=>{
      const part=await getDocFromServer(doc(ref,'output',String(n)))
      return (part.get('bytes') as Bytes).toUint8Array()
    })):[(reply.reply as Bytes).toUint8Array()]
    const blob=new Blob(payload.map(bytes=>new Uint8Array(bytes).buffer),{type:reply.file?'application/octet-stream':'application/json'})
    if(path==='/api/session' && reply.status===200){
      const member=JSON.parse(await blob.text())
      scopes.set(user,{campus:member.campus,role:member.role})
    }
    return new Response(blob,{status:Number(reply.status)})
  } catch(e) {
    if((e as {code?:string}).code==='permission-denied') {
      if(path==='/api/session') {scopes.delete(user);return failure(403,'Доступ ожидает подтверждения университетом.')}
      // A campus signal can advance before a completed response is downloaded.
      // GET can always be retried. Command retries reuse their existing receipt.
      return failure(503,'Доступ или состояние кампуса изменились. Обновите страницу и повторите действие.')
    }
    throw e
  }
}
