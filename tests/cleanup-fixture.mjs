import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getFirestore} from 'firebase-admin/firestore'
import {getAuth} from 'firebase-admin/auth'
import {randomUUID} from 'node:crypto'
export async function cleanupFixture(campus,emails=[]){
 if(!/^(?:qa-[0-9a-f]{8}|(?:ui|guest)-[0-9a-f-]{36})$/.test(campus))throw Error('Unexpected fixture identifier')
 process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
 process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
 const app=initializeApp({projectId:'demo-kampact'},randomUUID()),db=getFirestore(app),auth=getAuth(app)
 async function remove(ref){
  for(const col of await ref.listCollections())for(const child of (await col.get()).docs)await remove(child.ref)
  await ref.delete()
 }
 try{
  const users=new Set()
  for(const email of emails)if(email.endsWith('@example.test') || email==='registration-'+campus.slice(6)+'@kampact.invalid')try{users.add((await auth.getUserByEmail(email)).uid)}catch(e){if(e.code!=='auth/user-not-found')throw e}
  for(const scope of [campus,campus+'-b']){
   for(const d of (await db.collection('ideas').where('campus','==',scope).get()).docs){
    await remove(d.ref);await db.doc('globalCases/'+d.id).delete();await db.doc('publicIdeas/'+d.id).delete()
   }
   for(const d of (await db.collection('memberships').where('campus','==',scope).get()).docs)users.add(d.id)
   for(const d of (await db.collection('receipts').where('campus','==',scope).get()).docs)await d.ref.delete()
   await db.doc('campuses/'+scope).delete();await db.doc('campusSignals/'+scope).delete()
  }
  for(const uid of users){
   await remove(db.doc('memberships/'+uid))
   for(const c of ['registrationConsents','personalSignals','invitations','enrollmentRequests','studentApplications'])await db.doc(c+'/'+uid).delete()
   try{await auth.deleteUser(uid)}catch(e){if(e.code!=='auth/user-not-found')throw e}
  }
 }finally{await db.terminate();await deleteApp(app)}
}
