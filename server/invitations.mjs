import {randomInt,randomUUID,createHash} from 'node:crypto'
import {FieldValue} from 'firebase-admin/firestore'
const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const digest=value=>createHash('sha256').update(value).digest('hex')
export const validName=value=>typeof value==='string' && value.length<=50 && /^[\p{L}]+(?:[ ’'-][\p{L}]+)*$/u.test(value)
export function allowsInvitation(email){
 return typeof email==='string' && (/^invite-[a-z0-9-]+@example\.test$/.test(email) ||
   (email===process.env.KAMPACT_TEST_INBOX && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)))
}
export async function issueInvitation(auth,db,email='invite-'+randomUUID()+'@example.test'){
 if(!allowsInvitation(email))throw Error('Требуется синтетический адрес.')
 const ownerInbox=!!process.env.KAMPACT_TEST_INBOX && email===process.env.KAMPACT_TEST_INBOX
 const code='KP-'+Array.from({length:3},()=>Array.from({length:4},()=>alphabet[randomInt(alphabet.length)]).join('')).join('-')
 const user=await auth.createUser({email,password:code,emailVerified:false}),campus='demo-defense'
 const expiresAt=Date.now()+7*86400000
 try{
  await auth.setCustomUserClaims(user.uid,{enrollment:'demo-v2',campus,...(ownerInbox ? {invitedEmail:email} : {})})
  await db.doc('invitations/'+user.uid).create({digest:digest(code),campus,access:'student',ownerInbox,state:'issued',expiresAt,attempts:0})
 }catch(e){await auth.updateUser(user.uid,{disabled:true});throw e}
 return {uid:user.uid,email,code,expiresAt}
}
export async function redeem(db,uid){
 const ref=db.doc('enrollmentRequests/'+uid),inv=db.doc('invitations/'+uid)
 return db.runTransaction(async tx=>{
  const [r,i]=await tx.getAll(ref,inv)
  if(!r.exists || r.get('state')!=='pending')return
  const data=r.data(),ticket=i.data()
  const valid=ticket?.state==='issued' && ticket.expiresAt>Date.now() && ticket.attempts<5 && ticket.access==='student' &&
   data.campus===ticket.campus && data.proof===ticket.digest && validName(data.firstName) && validName(data.lastName)
  if(!valid){
    if(ticket?.state==='issued')tx.update(inv,{attempts:FieldValue.increment(1)})
    tx.set(ref,{state:'denied'});return
  }
  const name=data.firstName+' '+Array.from(data.lastName)[0]+'.'
  // A pre-authorized seat is readable only with a verified token for the invited mailbox.
  if(ticket.ownerInbox){
    tx.create(db.doc('memberships/'+uid),{campus:ticket.campus,role:'student',active:true,name})
  }
  tx.create(db.doc('registrationConsents/'+uid),{name,firstName:data.firstName,lastName:data.lastName,campus:ticket.campus,version:'demo-v2',at:FieldValue.serverTimestamp()})
  tx.update(inv,{state:'used',usedAt:FieldValue.serverTimestamp()})
  tx.set(ref,{state:'accepted'})
 })
}
export function watchInvitations(db){
 return db.collection('enrollmentRequests').where('state','==','pending').onSnapshot(s=>{
  for(const d of s.docChanges())if(d.type!=='removed')void redeem(db,d.doc.id).catch(()=>process.exit(1))
 },()=>process.exit(1))
}
