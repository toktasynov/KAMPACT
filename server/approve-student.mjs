import {FieldValue} from 'firebase-admin/firestore'
import {pathToFileURL} from 'node:url'
import {connect} from './config.mjs'
import {validName} from './invitations.mjs'

// All three inputs come from an operator after an independent university check.
// subject is a stable opaque UUID for the university person, never an application ID.
export async function approveStudent(auth,db,project,email,campus,subject){
  if(typeof email!=='string' || !/^[a-z0-9-]{1,60}$/.test(campus || '') ||
     !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(subject || ''))
    throw Error('Укажите проверенные университетом адрес, кампус и постоянный UUID студента.')
  const user=await auth.getUserByEmail(email)
  if(user.disabled || !user.emailVerified || user.customClaims?.enrollment)
    throw Error('Требуется самостоятельный аккаунт с подтверждённой почтой.')
  const application=db.doc('studentApplications/'+user.uid)
  const member=db.doc('memberships/'+user.uid)
  const identity=db.doc('campuses/'+campus+'/verifiedStudents/'+subject.toLowerCase())
  await db.runTransaction(async tx=>{
    const [app,existing,seat,policy,site]=await tx.getAll(application,member,identity,db.doc('enrollmentPolicy/current'),db.doc('campuses/'+campus))
    const data=app.data(),settings=policy.data()
    const testGrant=settings?.mode==='testers' && user.customClaims?.testInbox ? (await tx.get(db.doc('testMailboxes/'+user.customClaims.testInbox))).data() : undefined
    if(!site.exists || !(settings?.mode==='students' || (settings?.mode==='testers' && testGrant?.uid===user.uid && testGrant.email===user.email) || (settings?.mode==='mailbox' && user.customClaims?.testRegistration===true && user.customClaims.invitedEmail===user.email)) || settings.project!==project ||
       !Object.hasOwn(settings.campuses || {},campus) || data?.campus!==campus || data.version!==settings.termsVersion ||
       !validName(data.name) || !validName(data.lastName))throw Error('Проверьте кампус, согласие и заявку.')
    if(existing.exists || seat.exists){
      if(seat.get('uid')===user.uid && existing.get('active')===true &&
         existing.get('role')==='student' && existing.get('campus')===campus)return
      throw Error('Эта университетская запись или аккаунт уже связаны с членством.')
    }
    tx.create(identity,{uid:user.uid,at:FieldValue.serverTimestamp()})
    tx.create(member,{campus,role:'student',active:true,name:data.name+' '+Array.from(data.lastName)[0]+'.'})
    tx.set(db.doc('campusSignals/'+campus),{at:FieldValue.serverTimestamp()})
  })
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const {auth,db,config}=connect()
  try{await approveStudent(auth,db,config.projectId,...process.argv.slice(2));console.log('Студенческий доступ подтверждён.')}
  finally{await db.terminate()}
}
