import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {randomUUID,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {connect} from '../server/config.mjs'
import {approveStudent} from '../server/approve-student.mjs'
import {allowMailbox} from '../server/test-mailboxes.mjs'
import {watchMailbox} from '../server/mailbox.mjs'

const project='demo-kampact',api='http://127.0.0.1:4782/api',identity='http://127.0.0.1:9099'
process.env.KAMPACT_EMULATOR='1'
process.env.VITE_KAMPACT_STUDENT_ENROLLMENT_PROJECT=project
const {auth,db,config}=connect(),env={KAMPACT_ENROLLMENT_KEY:randomBytes(32).toString('hex')}
const campus='qa-'+randomUUID().slice(0,8),subject=randomUUID(),records=[]
const policy=db.doc('enrollmentPolicy/current'),site=db.doc('campuses/'+campus)
const browser=await chromium.launch({channel:'chrome'}),server=await createServer({mode:'cloud',server:{host:'127.0.0.1',port:0},logLevel:'error'})
let stop,created=false
async function identityCall(method,data){
  const response=await fetch(identity+'/identitytoolkit.googleapis.com/v1/accounts:'+method+'?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  assert.equal(response.status,200)
  return response.json()
}
async function signup(name){
  const email=randomUUID()+'@example.test',password=randomUUID()
  const entry=await allowMailbox(auth,db,email,env)
  records.push(entry)
  assert.deepEqual(await allowMailbox(auth,db,email.toUpperCase(),env),entry)
  const context=await browser.newContext(),page=await context.newPage()
  await page.goto(server.resolvedUrls.local[0]+'#auth/register')
  assert.equal(await page.locator('[name=invite]').count(),0)
  await page.locator('[name=email]').fill(email)
  await page.getByRole('button',{name:'Получить письмо'}).click()
  await page.getByRole('status').filter({hasText:'Откройте письмо'}).waitFor()
  const {oobCodes}=await (await fetch(identity+'/emulator/v1/projects/'+project+'/oobCodes')).json()
  const mails=oobCodes.filter(m=>m.email===email)
  assert.deepEqual(mails.map(m=>m.requestType),['VERIFY_EMAIL'])
  await identityCall('update',{oobCode:mails[0].oobCode})
  const destination=new URL(mails[0].oobLink).searchParams.get('continueUrl')
  assert.equal(new URL(destination).origin,new URL(server.resolvedUrls.local[0]).origin)
  await page.goto(destination)
  for(const [field,value] of Object.entries({email,name,lastName:'Тестов',password,confirm:password}))await page.locator('[name='+field+']').fill(value)
  await page.getByRole('checkbox').check()
  await page.getByRole('button',{name:'Создать аккаунт'}).click()
  await page.locator('input[autocomplete=current-password]').waitFor()
  await page.locator('[name=email]').fill(email);await page.locator('[name=password]').fill(password)
  await page.getByRole('button',{name:'Войти',exact:true}).click()
  await page.getByRole('alert').filter({hasText:'Доступ ожидает подтверждения университетом.'}).waitFor()
  const {idToken}=await identityCall('signInWithPassword',{email,password,returnSecureToken:true})
  return {...entry,email,idToken}
}
async function request(user,path,command){
  const r=await fetch(api+'/'+path,{method:command?'POST':'GET',headers:{Authorization:'Bearer '+user.idToken,'Content-Type':'application/json'},...(command?{body:JSON.stringify({command,requestId:randomUUID()})}:{})})
  assert.equal(r.status,200);return r.json()
}
try{
  await policy.create({mode:'testers',project,campuses:{[campus]:'Тестовый кампус'},termsVersion:'qa'});created=true
  await site.create({name:'Тестовый кампус',lastNumber:0,threshold:2})
  await server.listen()
  stop=watchMailbox({db,config,env,site:server.resolvedUrls.local[0]})
  const guest=await browser.newPage();await guest.goto(server.resolvedUrls.local[0]+'#auth/register')
  await guest.locator('[name=email]').fill('outside@example.test')
  await guest.getByRole('button',{name:'Получить письмо'}).click()
  await guest.getByRole('alert').filter({hasText:'Этот адрес'}).waitFor()
  const author=await signup('Алма'),peer=await signup('Арман')
  assert.notEqual(author.uid,peer.uid)
  await approveStudent(auth,db,project,author.email,campus,subject)
  await assert.rejects(()=>approveStudent(auth,db,project,peer.email,campus,subject),/уже связаны/)
  await approveStudent(auth,db,project,peer.email,campus,randomUUID())
  const id=randomUUID(),idea={id,title:'Тест взаимодействия',category:'Кампус',description:'Предложение студента',benefit:'Совместный пилот',location:'',materials:[],participate:true}
  await request(author,'commands',{type:'create',idea})
  assert.equal((await request(peer,'list'))[0].id,id)
  await Promise.all([1,2].map(()=>request(peer,'commands',{type:'act',id,action:{type:'support',active:true}})))
  assert.deepEqual((await request(author,'list'))[0].supporters,[peer.uid])
  console.log('PASS two independent registrations, email verification, password login, private allowlist, unique student seat and one vote observed by author')
}finally{
  stop?.();await browser.close();await server.close()
  if(created){
    for(const {uid,digest} of records){
      for(const col of ['testMailboxes','testMailboxRequests'])await db.doc(col+'/'+digest).delete()
      for(const col of ['memberships','studentApplications'])await db.doc(col+'/'+uid).delete()
      for(const t of (await db.collection('mailboxTickets').where('uid','==',uid).get()).docs)await t.ref.delete()
      await auth.deleteUser(uid)
    }
    for(const col of ['ideas','receipts'])for(const row of (await db.collection(col).where('campus','==',campus).get()).docs)await db.recursiveDelete(row.ref)
    await db.recursiveDelete(site);await db.doc('campusSignals/'+campus).delete();await policy.delete()
  }
  await db.terminate()
}
