import {createHash, createHmac} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {createInterface} from 'node:readline/promises'
import {connect} from './config.mjs'

export const inboxId=email=>createHash('sha256').update(email).digest('hex')
function derive(key,purpose,email){
  if(!/^[0-9a-f]{64}$/.test(key || ''))throw Error('Проверьте закрытый ключ тестовой регистрации.')
  return createHmac('sha256',Buffer.from(key,'hex')).update(purpose+'|'+email).digest('base64url')
}
export function mailboxPassword(grant,env){
  if(grant.legacy){
    if(grant.email!==env.KAMPACT_MAILBOX_EMAIL || !env.KAMPACT_MAILBOX_BOOTSTRAP)throw Error('Проверьте прежнюю настройку ящика.')
    return env.KAMPACT_MAILBOX_BOOTSTRAP
  }
  return derive(env.KAMPACT_ENROLLMENT_KEY,'bootstrap',grant.email)
}
// Retrying after a partial Auth/Firestore write resolves to the same UID.
export async function allowMailbox(auth,db,address,env=process.env){
  const email=address?.trim().toLowerCase()
  if(!email || email.length>254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw Error('Проверьте тестовый адрес.')
  const digest=inboxId(email),ref=db.doc('testMailboxes/'+digest)
  const legacy=email===env.KAMPACT_MAILBOX_EMAIL
  const expected='test-'+derive(env.KAMPACT_ENROLLMENT_KEY,'uid',email)
  let user
  try{user=await auth.getUserByEmail(email)}catch(e){if(e.code!=='auth/user-not-found')throw e}
  if(!user){
    if(legacy)throw Error('Исходный UID должен существовать.')
    try{user=await auth.createUser({uid:expected,email,password:mailboxPassword({email},env)})}
    catch(e){if(!['auth/uid-already-exists','auth/email-already-exists'].includes(e.code))throw e;user=await auth.getUserByEmail(email)}
  }
  const claims=user.customClaims || {}
  if(user.disabled || (legacy ? claims.testRegistration!==true || claims.invitedEmail!==email : user.uid!==expected))throw Error('Адрес уже закреплён за другим аккаунтом.')
  if(claims.testInbox!==digest || claims.testRegistration!==true || claims.invitedEmail!==email)
    await auth.setCustomUserClaims(user.uid,{...claims,testRegistration:true,invitedEmail:email,testInbox:digest})
  await ref.set({uid:user.uid,email,legacy})
  return {uid:user.uid,digest}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const {auth,db}=connect()
  try{
    let address=process.argv[2]
    if(!address){
      const prompt=createInterface({input:process.stdin,output:process.stdout})
      try{address=await prompt.question('Тестовый email: ')}finally{prompt.close()}
    }
    await allowMailbox(auth,db,address)
    console.log('Тестовый адрес разрешён. Участник может запросить письмо.')
  }finally{await db.terminate()}
}
