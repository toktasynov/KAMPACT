import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {connect} from './config.mjs'
import {issueInvitation} from './invitations.mjs'
const {auth,db,config}=connect()
try{
 if(process.argv[2]==='revoke'){
  const uid=process.argv[3]
  if(!uid || !/^[\w-]+$/.test(uid))throw Error('Укажите UID приглашения.')
  await db.doc('invitations/'+uid).update({state:'revoked'})
  await auth.updateUser(uid,{disabled:true})
  await auth.revokeRefreshTokens(uid)
  console.log('Приглашение отозвано.')
 }else{
  const email=process.argv[2]?.trim().toLowerCase()
  if(!config.emulator && (!email || email!==process.env.KAMPACT_TEST_INBOX || email.endsWith('@example.test')))
    throw Error('Укажите согласованный тестовый ящик и задайте KAMPACT_TEST_INBOX в операторской консоли.')
  const ticket=await issueInvitation(auth,db,email)
  const file=join(homedir(),'kampact-invite-'+ticket.uid+'.txt')
  await writeFile(file,[ticket.email,ticket.code,new Date(ticket.expiresAt).toISOString()].join('\n'),{flag:'wx',mode:0o600})
  console.log(file)
 }
}finally{await db.terminate()}
