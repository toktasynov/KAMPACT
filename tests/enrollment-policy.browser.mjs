// Exercise the future opt-in on loopback with synthetic data only.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {initializeApp} from 'firebase-admin/app'
import {getFirestore} from 'firebase-admin/firestore'
import {getAuth} from 'firebase-admin/auth'
import {approveStudent} from '../server/approve-student.mjs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const project='demo-kampact'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
process.env.VITE_KAMPACT_STUDENT_ENROLLMENT_PROJECT=project
const db=getFirestore(initializeApp({projectId:project})),ref=db.doc('enrollmentPolicy/current')
const config=await (await fetch('http://127.0.0.1:4782/api/config')).json()
assert.equal(config.projectId,project);assert.equal(config.emulator,true)
const server=await createServer({mode:'cloud',server:{host:'127.0.0.1',port:0,strictPort:true},logLevel:'error'})
const browser=await chromium.launch({channel:'chrome'})
const campus='qa-'+randomUUID().slice(0,8), subject=randomUUID(), auth=getAuth()
const email=randomUUID()+'@example.test',pass=randomUUID()+'!'
const site=db.doc('campuses/'+campus)
let created=false,createdSite=false,second

try{
 await ref.create({project,mode:'students',campuses:{[campus]:'Тестовый университет'},termsVersion:'emulator-1',termsPath:'/terms.html'})
 created=true
 await site.create({name:'Тестовый университет',lastNumber:0,threshold:1});createdSite=true
 await server.listen()
 const page=await browser.newPage()
 await page.goto(server.resolvedUrls.local[0]+'#auth/register')
 const button=(name)=>page.getByRole('button',{name,exact:true})
 await page.locator('input[name=name]').fill('Арман');await page.locator('input[name=lastName]').fill('Алтын')
 await page.getByLabel('Электронная почта').fill(email)
 await page.locator('[name=password]').fill(pass);await page.locator('[name=confirm]').fill(pass)
 await page.getByLabel('Университет').selectOption(campus)
 assert.equal(await page.locator('[name=invite]').count(),0)
 await page.getByRole('checkbox').check()
 await page.getByRole('button',{name:'Создать аккаунт',exact:true}).click()
 await page.getByRole('status').filter({hasText:'Ссылка для подтверждения отправлена'}).waitFor()
 const user=await getAuth().getUserByEmail(email),application=await db.doc('studentApplications/'+user.uid).get()
 const uid=user.uid
 assert.equal(application.get('campus'),campus);assert.equal(application.get('version'),'emulator-1')
 const member=db.doc('memberships/'+uid)
 assert.equal((await member.get()).exists,false)
 const approve=()=>approveStudent(auth,db,project,email,campus,subject)
 await assert.rejects(approve,/подтверждённой почтой/)
 const codes=await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/'+project+'/oobCodes')).json()
 const mail=codes.oobCodes.find(c=>c.email===email && c.requestType==='VERIFY_EMAIL')
 const link=new URL(mail.oobLink);assert.equal(link.origin,'http://127.0.0.1:9099')
 const tab=await browser.newPage();assert.equal((await tab.goto(link.href)).status(),200);await tab.close()
 await page.getByLabel('Электронная почта').fill(email);await page.getByLabel('Пароль',{exact:true}).fill(pass)
 await button('Войти').click()
 await page.getByRole('alert').filter({hasText:'Доступ ожидает подтверждения университетом.'}).waitFor()
 assert.equal((await member.get()).exists,false)
 const privateUrl='http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents/studentApplications/'+uid
 assert.equal((await fetch(privateUrl)).status,403)
 await assert.rejects(()=>approveStudent(auth,db,project,email,'other',subject))
 await Promise.all([approve(),approve()])
 assert.deepEqual((await member.get()).data(),{active:true,campus,role:'student',name:'Арман А.'})
 await button('Обновить доступ').click();await page.locator('.identity').getByText('Арман А.',{exact:false}).first().waitFor()
 second=await auth.createUser({email:randomUUID()+'@example.test',emailVerified:true})
 await db.doc('studentApplications/'+second.uid).create(application.data())
 await assert.rejects(()=>approveStudent(auth,db,project,second.email,campus,subject),/уже связаны/)
 assert.equal((await db.doc('memberships/'+second.uid).get()).exists,false)
 await ref.update({mode:'invitation'})
 const closed=await browser.newPage();await closed.goto(server.resolvedUrls.local[0]+'#auth/register')
 await closed.locator('[name=invite]').waitFor()
 console.log('PASS: invite-free signup, verification link, campus check, private name, one student seat, closed mode.')
}finally{
 await browser.close()
 const user=await auth.getUserByEmail(email).catch(e=>{if(e.code!=='auth/user-not-found')throw e})
 for(const u of [user,second].filter(Boolean)){
   await db.recursiveDelete(db.doc('memberships/'+u.uid));await db.doc('studentApplications/'+u.uid).delete();await auth.deleteUser(u.uid)
 }
 if(createdSite){await db.recursiveDelete(site);await db.doc('campusSignals/'+campus).delete()}
 if(created)await ref.delete();await server.close();await db.terminate()
}
