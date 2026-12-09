import {randomBytes, createHash, createCipheriv} from 'node:crypto'
import {initializeApp,deleteApp} from 'firebase/app'
import {initializeAuth,inMemoryPersistence,connectAuthEmulator,signInWithEmailAndPassword,sendEmailVerification} from 'firebase/auth'
import {mailboxPassword} from './test-mailboxes.mjs'
import {Timestamp} from 'firebase-admin/firestore'

const hash = value => createHash('sha256').update(value).digest('hex')
export function watchMailbox({db,config,email,password,site='https://kampact.web.app/',env=process.env}) {
  async function processMail(queue,id,multiple) {
    const job=await db.runTransaction(async tx=>{
      const snap=await tx.get(queue), policy=(await tx.get(db.doc('enrollmentPolicy/current'))).data()
      if(snap.get('id')!==id || snap.get('state')!=='pending')return
      const grant=multiple ? (await tx.get(db.doc('testMailboxes/'+queue.id))).data() : {email}
      const modeOk=multiple ? policy?.mode==='testers' && queue.id===snap.get('inbox') : policy?.mode==='mailbox' && policy.inboxDigest===snap.get('inbox')
      if(!modeOk || policy.project!==config.projectId || !grant?.email || hash(grant.email)!==snap.get('inbox') || Date.now()-snap.get('at').toMillis()>300000){
        tx.update(queue,{state:'failed'});return
      }
      tx.update(queue,{state:'working'})
      return {...snap.data(),grant}
    })
    if(!job)return
    const app=initializeApp(config,'mail-'+id)
    let state='failed', ticket
    try {
      const auth=initializeAuth(app,{persistence:inMemoryPersistence})
      if(config.emulator)connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
      const {email}=job.grant
      const credential=multiple ? mailboxPassword(job.grant,env) : password
      const {user}=await signInWithEmailAndPassword(auth,email,credential)
      const {claims}=await user.getIdTokenResult()
      if((multiple && (user.uid!==job.grant.uid || claims.testInbox!==queue.id)) || claims.testRegistration!==true || claims.invitedEmail!==email ||
         (await db.doc('memberships/'+user.uid).get()).exists)throw Error('mailbox-ineligible')
      const secret=randomBytes(32), iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',secret,iv)
      const sealed=Buffer.concat([cipher.update(credential,'utf8'),cipher.final(),cipher.getAuthTag()])
      const token=secret.toString('hex')
      ticket=db.doc('mailboxTickets/'+hash(token))
      await ticket.create({uid:user.uid,iv:iv.toString('base64'),sealed:sealed.toString('base64'),until:Timestamp.fromMillis(Date.now()+3600000)})
      const expired=await db.collection('mailboxTickets').where('until','<=',Timestamp.now()).limit(10).get()
      for(const old of expired.docs)await old.ref.delete()
      auth.languageCode=job.lang
      // Only the mailbox owner receives the decryption key. It never enters the public queue.
      await sendEmailVerification(user,{url:site+'#auth/register?ticket='+token})
      state='sent'
    }catch(e){
      if(ticket)await ticket.delete()
      console.error('Mailbox verification:',e.code || e.name)
    }finally{
      await deleteApp(app)
      await db.runTransaction(async tx=>{if((await tx.get(queue)).get('id')===id)tx.update(queue,{state})})
    }
  }
  function receive(s,multiple){if(s.get('state')==='pending')void processMail(s.ref,s.get('id'),multiple).catch(e=>console.error('Mailbox request:',e.code||e.name))}
  function failed(e){console.error('Mailbox listener:',e.code);process.exit(1)}
  const stop=db.collection('testMailboxRequests').where('state','==','pending').onSnapshot(s=>{
    for(const change of s.docChanges())if(change.type!=='removed')receive(change.doc,true)
  },failed)
  const old=email && password ? db.doc('mailboxVerification/current').onSnapshot(s=>receive(s,false),failed) : undefined
  return ()=>{stop();old?.()}
}
