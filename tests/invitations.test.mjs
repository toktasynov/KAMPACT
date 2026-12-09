import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID,createHash} from 'node:crypto'
import {initializeApp} from 'firebase-admin/app'
import {getFirestore} from 'firebase-admin/firestore'
import {getAuth} from 'firebase-admin/auth'
import {issueInvitation,redeem} from '../server/invitations.mjs'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
test('Private, one-time, expiring and revocable campus invitations',async()=>{
 const db=getFirestore(initializeApp({projectId:'demo-kampact'})),auth=getAuth(),tickets=[]
 try{
 for(const mode of ['valid','invalid','expired','revoked','locked','campus']){
  const issued=await issueInvitation(auth,db);tickets.push(issued.uid)
  assert.match(issued.code,/^KP-(?:[A-Z2-9]{4}-){2}[A-Z2-9]{4}$/)
  const ref=db.doc('enrollmentRequests/'+issued.uid),inv=db.doc('invitations/'+issued.uid)
  if(mode==='expired')await inv.update({expiresAt:Date.now()-1})
  if(mode==='revoked')await inv.update({state:'revoked'})
  if(mode==='locked')await inv.update({attempts:5})
  const input={firstName:'Арман',lastName:'Алтын',campus:mode==='campus'?'other':'demo-defense',proof:createHash('sha256').update(mode==='invalid'?randomUUID():issued.code).digest('hex'),state:'pending'}
  await ref.set(input);await Promise.all([redeem(db,issued.uid),redeem(db,issued.uid)])
  assert.equal((await ref.get()).get('state'),mode==='valid'?'accepted':'denied')
  if(mode==='valid'){
   assert.equal((await db.doc('registrationConsents/'+issued.uid).get()).get('name'),'Арман А.')
   await ref.set(input);await redeem(db,issued.uid);assert.equal((await ref.get()).get('state'),'denied')
   for(const path of ['invitations/','registrationConsents/','enrollmentRequests/']){
    const response=await fetch('http://127.0.0.1:8080/v1/projects/demo-kampact/databases/(default)/documents/'+path+issued.uid)
    assert.equal(response.status,403)
   }
  }
 }
 }finally{for(const uid of tickets){await Promise.all(['invitations/','enrollmentRequests/','registrationConsents/'].map(p=>db.doc(p+uid).delete()));await auth.deleteUser(uid)}await db.terminate()}
})
