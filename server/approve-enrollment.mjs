// Operator approval for invited demo students. No client-supplied role or campus.
import {allowsInvitation} from './invitations.mjs'
import {connect} from './config.mjs'
import {FieldValue} from 'firebase-admin/firestore'
const {auth,db}=connect()
try {
 const email=process.argv[2]
 if(!allowsInvitation(email))throw Error('Укажите адрес демо-приглашения.')
 const user=await auth.getUserByEmail(email),campus='demo-defense'
 if(user.disabled || !user.emailVerified || user.customClaims?.campus!==campus || user.customClaims?.enrollment!=='demo-v2')throw Error('Приглашение или адрес не подтверждены.')
 await db.runTransaction(async tx=>{
   const ref=db.collection('memberships').doc(user.uid),campusRef=db.collection('campuses').doc(campus)
   const [consent,previous,site,inv]=await tx.getAll(db.collection('registrationConsents').doc(user.uid),ref,campusRef,db.doc('invitations/'+user.uid))
   if(inv.get('state')!=='used' || consent.get('version')!=='demo-v2' || consent.get('campus')!==campus)throw Error('Нет действительного согласия.')
   if(previous.exists){if(previous.get('campus')===campus && previous.get('role')==='student' && previous.get('active'))return;throw Error('Существующее членство требует отдельного рассмотрения.')}
   if(!site.exists)tx.create(campusRef,{name:'Демонстрационный кампус',threshold:3,lastNumber:0})
   tx.create(ref,{active:true,role:'student',campus,name:consent.get('name')})
   tx.set(db.collection('campusSignals').doc(campus),{at:FieldValue.serverTimestamp()})
 })
 console.log('Допуск студента подтверждён.')
}finally{await db.terminate()}
