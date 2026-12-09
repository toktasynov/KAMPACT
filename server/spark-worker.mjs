// Trusted process on the operator's computer. Only outbound Firebase connections.
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { connect } from './config.mjs'
import { RequestError } from './input.mjs'
import { validName } from './invitations.mjs'
import { operation } from './operations.mjs'
const {db,auth,config}=connect()
const {watchInvitations}=await import('./invitations.mjs')
watchInvitations(db)
const {watchMailbox}=await import('./mailbox.mjs')
watchMailbox({db,config,email:process.env.KAMPACT_MAILBOX_EMAIL,password:process.env.KAMPACT_MAILBOX_BOOTSTRAP})
const queue=db.collection('campusRequests'), chunkSize=196608, lifetime=120000
async function removeRequest(ref,job) {
  const batch=db.batch()
  for(let i=0;i<(job.parts || 0);i++)batch.delete(ref.collection('input').doc(String(i)))
  for(let i=0;i<(job.partsOut || 0);i++)batch.delete(ref.collection('output').doc(String(i)))
  batch.delete(ref)
  await batch.commit()
}
async function claim(ref) {
  return db.runTransaction(async tx=>{
    const job=(await tx.get(ref)).data()
    if (!job || job.state!=='pending') return
    tx.update(ref,{state:'working'})
    return job
  })
}
async function openMembership(uid) {
  const ref=db.doc('memberships/'+uid)
  return db.runTransaction(async tx=>{
    const [existing,policy,campus,application,consent]=await tx.getAll(
      ref,db.doc('enrollmentPolicy/current'),db.doc('campuses/demo-defense'),
      db.doc('studentApplications/'+uid),db.doc('registrationConsents/'+uid)
    )
    if(existing.exists)return existing.data()
    if(policy.get('mode')!=='students' || policy.get('openCampus')!=='demo-defense' ||
       policy.get('project')!==config.projectId || !campus.exists)return
    const firstName=application.get('name') ?? consent.get('firstName')
    const lastName=application.get('lastName') ?? consent.get('lastName')
    const name=validName(firstName) && validName(lastName) ? firstName+' '+Array.from(lastName)[0]+'.' : 'Участник'
    const member={campus:'demo-defense',role:'student',active:true,name,admission:'open'}
    tx.create(ref,member)
    return member
  })
}
async function run(ref) {
  const job=await claim(ref)
  if(!job)return
  let result,status=200
  try {
    if(job.created.toMillis()+lifetime<Date.now()) {await removeRequest(ref,job);return}
    const [user,profile]=await Promise.all([auth.getUser(job.uid),db.collection('memberships').doc(job.uid).get()])
    if(user.disabled || !user.emailVerified || (user.customClaims?.invitedEmail && user.email!==user.customClaims.invitedEmail) || Date.parse(user.tokensValidAfterTime)>job.authTime*1000)
      throw new RequestError(401,'Войдите в аккаунт ещё раз.')
    const member=profile.data() ?? (job.path==='/api/session' ? await openMembership(job.uid) : undefined)
    if(!member?.active || (job.path!=='/api/session' && (member.role!==job.role || member.campus!==job.campus)))throw new RequestError(403,'Доступ изменился.')
    let bytes=job.body
    if(job.parts) {
      const parts=await db.getAll(...Array.from({length:job.parts},(_,n)=>ref.collection('input').doc(String(n))))
      if(parts.some(p=>!p.exists))throw new RequestError(400,'Получены не все части запроса.')
      bytes=Buffer.concat(parts.map(s=>s.get('bytes')))
    }
    if(bytes.length>(job.path==='/api/personal'?7*1024*1024:1500000))throw new RequestError(413,'Слишком большой запрос.')
    let input
    if(bytes.length)try{input=JSON.parse(bytes.toString())}catch{throw new RequestError(400,'Не удалось прочитать запрос.')}
    result=await operation(db,job.uid,job.method,job.path,input,true)
    if(job.path==='/api/session') result.scope={campus:member.campus,role:member.role}
  } catch(e) {
    status=e instanceof RequestError?e.status:503
    if(status===503)console.error('Ошибка операции',e.code ?? e.name)
    result={json:{error:e instanceof RequestError?e.message:'Сервис временно недоступен.'}}
  }
  const bytes=result.file?.bytes ?? Buffer.from(JSON.stringify(result.json))
  if(bytes.length>8*1024*1024){
    await ref.update({state:'done',status:413,reply:Buffer.from('{"error":"Слишком большой ответ."}'),partsOut:0})
    return
  }
  const partsOut=bytes.length>24576?Math.ceil(bytes.length/chunkSize):0
  const batch=db.batch()
  for(let i=0;i<partsOut;i++)batch.set(ref.collection('output').doc(String(i)),{bytes:bytes.subarray(i*chunkSize,(i+1)*chunkSize)})
  for(let i=0;i<job.parts;i++)batch.delete(ref.collection('input').doc(String(i)))
  batch.update(ref,{parts:0,body:FieldValue.delete(),state:'done',status,partsOut,reply:partsOut?Buffer.alloc(0):bytes,
    file:!!result.file,...result.scope,...(result.campusStamp?{campusStamp:result.campusStamp}:{})})
  await batch.commit()
}
// Short-lived requests are explicitly removed. Spark billing-only TTL is unnecessary.
async function expired() {
  const docs=await queue.where('created','<',Timestamp.fromMillis(Date.now()-lifetime)).limit(100).get()
  for(const snap of docs.docs)await removeRequest(snap.ref,snap.data())
}
const pending=new Map()
let running=0
function drain() {
  while(running<4 && pending.size){
    const [id,ref]=pending.entries().next().value
    pending.delete(id);running++
    void run(ref).catch(e=>console.error('Ошибка очереди',e.code ?? e.name)).finally(()=>{running--;drain()})
  }
}
queue.where('state','==','pending').onSnapshot(snap=>{
  for(const change of snap.docChanges()) if(change.type==='added')pending.set(change.doc.id,change.doc.ref)
  drain()
},error=>{console.error('Подписка остановлена',error.code);process.exit(1)})
await expired()
setInterval(()=>void expired().catch(e=>console.error('Очистка очереди',e.code)),120000)
console.log('Обработчик KAMPACT:',config.projectId)
