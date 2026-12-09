import {watchMailbox} from '../server/mailbox.mjs'
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {initializeApp} from 'firebase-admin/app'
import {getFirestore} from 'firebase-admin/firestore'
import {getAuth} from 'firebase-admin/auth'
import {createHash, randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
const project='demo-kampact',email=randomUUID()+'@example.test',password=randomUUID()+'!'
process.env.VITE_KAMPACT_STUDENT_ENROLLMENT_PROJECT=project
const app=initializeApp({projectId:project}),db=getFirestore(app),auth=getAuth(app)
const policy=db.doc('enrollmentPolicy/current'),campus='demo-defense'
const server=await createServer({mode:'cloud',server:{host:'127.0.0.1',port:0},logLevel:'error'})
const browser=await chromium.launch({channel:'chrome'})
let uid,created=false,stop
const bootstrap=randomUUID()
try{
 const user=await auth.createUser({email,password:bootstrap});uid=user.uid
 await auth.setCustomUserClaims(uid,{testRegistration:true,invitedEmail:email})
 await policy.create({mode:'mailbox',project,inboxDigest:createHash('sha256').update(email).digest('hex'),campuses:{[campus]:'Кампус'},termsVersion:'mailbox-1'})
 created=true
 await server.listen()
 const page=await browser.newPage(),url=server.resolvedUrls.local[0]+'#auth/register'
 const config=await (await fetch(server.resolvedUrls.local[0]+'api/config')).json()
 assert.equal(config.emulator,true);assert.equal(config.projectId,project)
 stop=watchMailbox({db,config,email,password:bootstrap,site:server.resolvedUrls.local[0]})
 await page.goto(url)
 await page.locator('[name=email]').fill('other@example.test')
 await page.getByRole('button',{name:'Получить письмо'}).click()
 await page.getByRole('alert').filter({hasText:'Этот адрес'}).waitFor()
 await page.locator('[name=email]').fill(email)
 await page.getByRole('button',{name:'Получить письмо'}).click()
 await page.getByRole('status').filter({hasText:'Откройте письмо'}).waitFor()
 const codes=await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/'+project+'/oobCodes')).json()
 const messages=codes.oobCodes.filter(c=>c.email===email)
 assert.deepEqual(messages.map(m=>m.requestType),['VERIFY_EMAIL'])
 const mail=messages[0],link=new URL(mail.oobLink)
 assert.equal(link.searchParams.get('mode'),'verifyEmail')
 assert.equal((await auth.getUser(uid)).emailVerified,false)
 const destination=new URL(link.searchParams.get('continueUrl') || mail.continueUrl)
 assert.equal(destination.origin,new URL(url).origin)
 assert.match(destination.hash,/^#auth\/register\?ticket=[a-f0-9]{64}$/)
 // An unredeemed continuation alone must not grant a profile or a password change.
 await page.goto(destination.href)
 for(const [name,value] of Object.entries({email,password,confirm:password,name:'Арман',lastName:'Алтын'}))await page.locator('[name='+name+']').fill(value)
 await page.getByRole('checkbox').check()
 await page.getByRole('button',{name:'Создать аккаунт'}).click()
 await page.getByRole('alert').filter({hasText:'Откройте ссылку'}).waitFor()
 assert.equal((await db.doc('studentApplications/'+uid).get()).exists,false)
 const verify=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:mail.oobCode})})
 assert.equal(verify.status,200)
 await page.reload()
 for(const [name,value] of Object.entries({email,password,confirm:password,name:'Арман',lastName:'Алтын'}))await page.locator('[name='+name+']').fill(value)
 await page.getByRole('checkbox').check();assert.equal(await page.locator('[name=invite]').count(),0)
 await page.getByRole('button',{name:'Создать аккаунт'}).click()
 await page.locator('form input[autocomplete=current-password]').waitFor()
 assert.equal((await db.doc('studentApplications/'+uid).get()).get('name'),'Арман')
 assert.equal((await db.doc('memberships/'+uid).get()).exists,false)
 assert.equal((await auth.getUser(uid)).emailVerified,true)
 await page.locator('[name=email]').fill(email);await page.locator('[name=password]').fill(password)
 await page.getByRole('button',{name:'Войти',exact:true}).click()
 await page.getByRole('alert').filter({hasText:'Доступ ожидает подтверждения университетом.'}).waitFor()
 console.log('PASS: approved mailbox only; verification-only OOB; unverified continuation denied; user-chosen password; private application; verified login without membership.')
}finally{
 stop?.(); await browser.close();await server.close()
 if(created){
   await policy.delete();await db.doc('mailboxVerification/current').delete()
   for(const d of (await db.collection('mailboxTickets').where('uid','==',uid).get()).docs)await d.ref.delete()
 }
 if(uid){await db.doc('studentApplications/'+uid).delete();await auth.deleteUser(uid)}
 await db.terminate()
}
