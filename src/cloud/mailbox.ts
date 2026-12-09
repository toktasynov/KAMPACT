import {doc,getDoc,runTransaction,onSnapshot,serverTimestamp,type Firestore} from 'firebase/firestore'
import {signInWithEmailAndPassword,type Auth} from 'firebase/auth'
import {language} from '../language'

export async function requestMailbox(db:Firestore,inbox:string,multiple=false) {
  const ref=multiple ? doc(db,'testMailboxRequests',inbox) : doc(db,'mailboxVerification','current'),id=crypto.randomUUID()
  await runTransaction(db,async tx=>{
    const snapshot=await tx.get(ref).catch(e=>{
      if(multiple && e.code==='permission-denied')throw Error('not-allowed')
      throw e
    })
    const previous=snapshot.data(), now=Date.now()
    const prior=previous?.at?.toMillis() || 0
    const today=new Date(prior).toISOString().slice(0,10)===new Date(now).toISOString().slice(0,10)
    const count=today ? previous!.count+1 : 1
    if(count>5)throw Error('daily-limit')
    if(now-prior<300000)throw Error('cooldown')
    tx.set(ref,{id,inbox,count,at:serverTimestamp(),lang:language(),state:'pending'})
  })
  await new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>{stop();reject(Error('timeout'))},45000)
    const stop=onSnapshot(ref,s=>{
      if(s.get('id')!==id || !['sent','failed'].includes(s.get('state')))return
      clearTimeout(timer);stop()
      if(s.get('state')==='sent')resolve();else reject(Error('send'))
    },e=>{clearTimeout(timer);reject(e)})
  })
}

export function registrationTicket() {
  const candidate=new URLSearchParams(location.hash.split('?')[1]).get('ticket')
  if(candidate && /^[a-f0-9]{64}$/.test(candidate)){
    sessionStorage.setItem('kampact.verify.ticket',candidate)
    history.replaceState(null,'',location.pathname+location.search+'#auth/register')
  }
  return sessionStorage.getItem('kampact.verify.ticket')
}

export async function openMailbox(auth:Auth,db:Firestore,email:string,password:string,ticket:string|null){
  if(!ticket)return signInWithEmailAndPassword(auth,email,password)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ticket))
  const id=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  const snap=await getDoc(doc(db,'mailboxTickets',id)).catch(e=>{
    if(e.code==='permission-denied')throw Error('expired')
    throw e
  })
  const data=snap.data()
  if(!data)throw Error('expired')
  const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(ticket.match(/../g)!,s=>parseInt(s,16)),'AES-GCM',false,['decrypt'])
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(data.iv)},key,bytes(data.sealed))
  const account=await signInWithEmailAndPassword(auth,email,new TextDecoder().decode(plain)).catch(e=>{
    if(e.code!=='auth/invalid-credential' && e.code!=='auth/wrong-password')throw e
    return signInWithEmailAndPassword(auth,email,password)
  })
  if(account.user.uid!==data.uid)throw Error('mailbox')
  return account
}
