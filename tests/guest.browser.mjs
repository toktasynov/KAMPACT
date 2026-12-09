import {cleanupFixture} from './cleanup-fixture.mjs'
// Only the local Hosting, Auth and Firestore emulators are accepted.
import assert from 'node:assert/strict'
import {mutate} from '../server/store.mjs'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright-core'
import {initializeApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {getFirestore} from 'firebase-admin/firestore'
import {publishCopy,publicCopy} from '../server/publication.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
const project='demo-kampact',site='http://127.0.0.1:5000/',db=getFirestore(initializeApp({projectId:project}))
db.settings({ignoreUndefinedProperties:true})
const unique=randomUUID(),id='guest-'+unique,email=unique+'@example.test',password=randomUUID()+'!',campus='guest-'+unique
const defaultCampus=db.doc('campuses/demo-defense'),createdCampus=!(await defaultCampus.get()).exists
if(createdCampus)await defaultCampus.create({name:'Демонстрационный кампус',threshold:1,lastNumber:0})
const auth=getAuth(),browser=await chromium.launch({channel:'chrome'})
const cleanupEmails=[email]
const button=(p,name)=>p.getByRole('button',{name,exact:true})
try{
 const acct=await auth.createUser({email,password,emailVerified:true})
 await db.collection('memberships').doc(acct.uid).set({active:true,role:'student',name:'Тест',campus})
 await db.collection('campuses').doc(campus).set({name:'Демо',threshold:3,lastNumber:1})
 const input={id,title:'Guest QA '+unique,category:'Спорт',description:'Описание'}
 const core={...input,campus,authorId:'another',author:'Тест',status:'review',number:'001',createdAt:new Date().toISOString(),published:true,location:'',threshold:3}
 await db.collection('ideas').doc(id).set(core)
 assert.equal(publicCopy.safeParse({...input,author:'private'}).success,false)
 await publishCopy(db,input)
 const closed=id+'-closed';await db.collection('ideas').doc(closed).set({...core,id:closed,published:false})
 await assert.rejects(()=>publishCopy(db,{...input,id:closed}))
 const scaled=id+'-scaled';await db.collection('ideas').doc(scaled).set({...core,id:scaled,status:'scaled'})
 await publishCopy(db,{...input,id:scaled,title:'Global '+unique,result:'Тестовое измерение'})
 const api='http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents/'
 for(const path of ['ideas/'+id,'ideas/'+closed,'ideas/'+id+'/files/0','memberships/'+acct.uid,'registrationConsents/'+acct.uid,'globalCases/'+scaled]){
   assert.equal((await fetch(api+path)).status,403,path)
 }
 const pub=await (await fetch(api+'publicIdeas/'+id)).json()
 assert.deepEqual(Object.keys(pub.fields).sort(),['publicCampus','id','title','category','description','status','number','createdAt','votes','queued','publishedAt'].sort())
 assert.equal((await fetch(api+'publicIdeas/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:{title:{stringValue:'change'}}})})).status,403)
 const manifest=await (await fetch(site+'manifest.webmanifest')).json()
 assert.equal(manifest.display,'standalone')
 for(const [file,width] of [['icon-180.png',180],['icon-192.png',192],['icon-512.png',512]]){
   const image=Buffer.from(await (await fetch(site+file)).arrayBuffer());assert.equal(image.readUInt32BE(16),width);assert.equal(image.readUInt32BE(20),width)
 }
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const p=await ctx.newPage();p.setDefaultTimeout(18000)
 await p.goto(site+'account')
 await p.getByRole('heading',{name:'От студенческой идеи до реального изменения',exact:true}).waitFor()
 await button(p,'Предложить идею').click();await p.getByRole('dialog').waitFor();await button(p,'Закрыть').click()
 const menu=p.locator('.language-menu')
 for(const [lang,title] of [['kk','Студенттік идеядан нақты өзгеріске дейін'],['en','From a student idea to a real change'],['ru','От студенческой идеи до реального изменения']]){
   await menu.selectOption(lang);await p.getByRole('heading',{name:title,exact:true}).waitFor();await p.reload();await p.getByRole('heading',{name:title,exact:true}).waitFor()
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow '+lang)
   const brand=await p.locator('.brand').boundingBox(),actions=await p.locator('.top-actions').boundingBox()
   assert.ok(brand.x+brand.width<=actions.x || brand.y+brand.height<=actions.y,'mobile toolbar overlap '+lang)
 }
 await p.goto(site+'account'+'#demo/view/global');await button(p,'Global '+unique+' ↗').waitFor()
 await p.goto(site+'account'+'#demo/view/feed')
 await p.getByRole('textbox',{name:'Поиск идей'}).fill(input.title)
 await p.getByLabel('Категория идей').selectOption('Спорт')
 await button(p,input.title).click();await p.getByRole('heading',{name:input.title}).waitFor()
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copiedIdea=text}}}))
 await button(p,'Скопировать ссылку').click()
 assert.equal(await p.evaluate(()=>window.copiedIdea),'https://kampact.web.app/account#demo/'+id)
 for(const [tab,action] of [['Описание','Сохранить'],['Описание','Присоединиться к реализации'],['Обсуждения','Добавить предложение'],['Альтернативы','Предложить альтернативу']]){
   await button(p,tab).click();await button(p,action).click();await p.getByRole('dialog').waitFor();await p.getByRole('dialog').getByRole('button',{name:'Закрыть'}).click()
 }
 await button(p,'Описание').click()
 await button(p,'Поддержать идею').click();await p.getByRole('dialog').getByRole('button',{name:'Войти'}).click()
 await p.getByLabel('Электронная почта').fill(email);await p.getByLabel('Пароль',{exact:true}).fill(password);await button(p,'Войти').click()
 await p.waitForFunction(()=>document.activeElement?.getAttribute('data-action')==='vote')
 assert.ok(p.url().includes(id));await button(p,'Поддержать идею').click();await button(p,'Снять поддержку').waitFor();assert.equal((await db.doc('publicIdeas/'+id).get()).get('votes'),1)
 await p.locator('.identity').click();await button(p,'Выйти из аккаунта').click();await button(p,'Регистрация').click()
 await p.locator('[name=name]').fill('Арман');await p.locator('[name=lastName]').fill('Алтын');await p.getByLabel('Электронная почта').fill('real@example.org');await p.locator('[name=invite]').fill('invalid')
 await p.locator('[name=password]').fill(password);await p.locator('[name=confirm]').fill(password);await p.getByRole('checkbox').check()
 await button(p,'Создать аккаунт').click();await p.getByRole('alert').filter({hasText:'Формат кода'}).waitFor()
 // Complete a real invitation in the emulator, then approve the chosen student identity.
 const {issueInvitation}=await import('../server/invitations.mjs')
 process.env.KAMPACT_TEST_INBOX='registration-'+unique+'@kampact.invalid'
 const {email:invitedEmail,code:invite,uid}=await issueInvitation(auth,db,process.env.KAMPACT_TEST_INBOX)
 cleanupEmails.push(invitedEmail)
 const invited={uid}
 await menu.selectOption('en')
 await p.getByLabel('Email',{exact:true}).fill(invitedEmail)
 await p.getByLabel('Invitation code').fill(invite)
 await p.getByLabel('Name',{exact:true}).fill('Арман')
 await button(p,'Create account').click()
 await p.getByRole('status').filter({hasText:'Verification link sent'}).waitFor()
 await p.getByLabel('Email',{exact:true}).fill(invitedEmail)
 await p.getByLabel('Password',{exact:true}).fill(password)
 await button(p,'Sign in').click()
 const resend=p.getByRole('button',{name:/Resend email/})
 await resend.waitFor()
 assert.ok(await resend.isDisabled(),'initial verification starts cooldown')
 await p.evaluate(()=>{for(const key of Object.keys(sessionStorage))if(key.startsWith('kampact.mail.'))sessionStorage.removeItem(key)})
 await p.reload()
 await resend.click()
 await p.getByRole('status').filter({hasText:'Email sent'}).waitFor()
 assert.ok(await resend.isDisabled(),'resend starts a new cooldown')
 await button(p,'Sign out').click()
 const consent=await db.collection('registrationConsents').doc(invited.uid).get()
 assert.equal(consent.get('name'),'Арман А.')
 const codes=await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/'+project+'/oobCodes')).json()
 const mail=codes.oobCodes.findLast(c=>c.email===invitedEmail && c.requestType==='VERIFY_EMAIL')
 const verifyTab=await ctx.newPage()
 const link=new URL(mail.oobLink)
 assert.equal(link.origin,'http://127.0.0.1:9099')
 assert.equal((await verifyTab.goto(link.href)).status(),200)
 await verifyTab.close()
 assert.equal((await auth.getUser(uid)).emailVerified,true)
 const membership=await db.collection('memberships').doc(invited.uid).get()
 assert.equal(membership.get('role'),'student');assert.equal(membership.get('name'),consent.get('name'))
 await p.goto(site+'account'+'#demo')
 await button(p,'Propose an idea').click();await p.getByRole('dialog').getByRole('button',{name:'Sign in'}).click()
 await p.getByLabel('Email',{exact:true}).fill(invitedEmail);await p.getByLabel('Password',{exact:true}).fill(password)
 await button(p,'Sign in').click();await p.locator('.idea-form').waitFor()
 assert.ok(p.url().endsWith('#demo/new'))
 const reviewer='admin-'+unique
 await db.collection('memberships').doc(reviewer).set({active:true,role:'admin',campus,name:'Тест'})
 await mutate(db,reviewer,{type:'act',id,action:{type:'decline',note:'Тест отзыва публикации.'}},randomUUID())
 assert.equal((await fetch(api+'publicIdeas/'+id)).status,404)
 await p.evaluate(()=>localStorage.setItem('kampact.language','ru'))
 await p.evaluate(async()=>{await navigator.serviceWorker.ready})
 await p.reload();await ctx.setOffline(true);const offline=await ctx.newPage();await offline.goto(site+'account');await offline.getByText(/^(Нет подключения|Нет подключения к интернету)$/).first().waitFor();assert.equal(await offline.locator('.idea-form').count(),0)
 const cachePaths=await p.evaluate(async()=>{return (await Promise.all((await caches.keys()).map(async key=>(await (await caches.open(key)).keys()).map(k=>new URL(k.url).pathname)))).flat()})
 assert.ok(cachePaths.includes('/offline.html') && cachePaths.includes('/'));assert.ok(cachePaths.every(path=>['/','/offline.html','/manifest.webmanifest','/favicon.svg','/icon-180.png','/icon-192.png','/icon-512.png'].includes(path) || /^\/assets\/[\w.-]+\.(js|css|woff2)$/.test(path)));await ctx.setOffline(false)
 console.log('PASS: public listings, publication schema, guest access rules, mobile, languages, original text, sign-in intent, vote, registration restriction, offline page and cache.')
 }finally{
 await browser.close()
 // Withdraw only the public artefacts created by this run from the local preview.
 await Promise.all([id,id+'-scaled'].map(key=>db.collection('publicIdeas').doc(key).delete()))
 if(createdCampus)await defaultCampus.delete()
 await cleanupFixture(campus,cleanupEmails)
 await db.terminate()
}
