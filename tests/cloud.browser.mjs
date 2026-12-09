import {cleanupFixture} from './cleanup-fixture.mjs'
import { chromium } from 'playwright-core'
import { randomUUID,createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

if(process.argv.some(v=>v==='--published'||v==='--live'))throw Error('Запись тестовых данных разрешена только в эмуляторах.')
const published=false
const live=published || process.argv.includes('--live')
const spark=live || process.argv.includes('--spark')
const hostedEmulator=process.argv.includes('--hosting-emulator') && !live
const base=published?'https://kampact-campus-2026.web.app/':hostedEmulator?'http://127.0.0.1:5000/':spark?'http://127.0.0.1:5185/':process.argv.includes('--built')?'http://127.0.0.1:4782/':'http://127.0.0.1:5184/'
const mailbox='http://127.0.0.1:9099',project=live?process.env.KAMPACT_PROJECT:'demo-kampact'
const config=live?{projectId:project,apiKey:process.env.KAMPACT_WEB_API_KEY,authDomain:process.env.KAMPACT_AUTH_DOMAIN,emulator:false}:await (await fetch((spark?'http://127.0.0.1:4782/':base)+'api/config')).json()
assert.equal(config.emulator,!live);assert.equal(config.projectId,project)
if(live) assert.equal(project,'kampact-campus-2026','Проверьте целевой проект закрытой приёмки.')
const identityBase=live?'https://identitytoolkit.googleapis.com':mailbox+'/identitytoolkit.googleapis.com'
const operator=live?(await import('../server/config.mjs')).connect():null
async function mailCode(email,type) {
  if(operator) {
    const link=type==='VERIFY_EMAIL'?await operator.auth.generateEmailVerificationLink(email):await operator.auth.generatePasswordResetLink(email)
    const code=new URL(link).searchParams.get('oobCode')
    assert.ok(code)
    return code
  }
  const codes=await (await fetch(mailbox+'/emulator/v1/projects/'+project+'/oobCodes')).json()
  const entry=codes.oobCodes.find(c=>c.email===email && c.requestType===type)
  assert.ok(entry)
  return entry.oobCode
}
async function applyMailCode(method,body) {
  const response=await fetch(identityBase+'/v1/accounts:'+method+'?key='+encodeURIComponent(config.apiKey),{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  assert.equal(response.status,200)
}
const accounts=new Map(),identities=new Map()
const campus='ui-'+randomUUID(),title='Приёмка интерфейса '+campus.slice(-8), browsers=[]
const button=(p,name)=>p.getByRole('button',{name,exact:true})
async function enter(role,name,scope=campus) {
  const browser=await chromium.launch({channel:'chrome'})
  browsers.push(browser)
  const page=await browser.newPage()
  page.setDefaultTimeout(30000)
  if(spark && !hostedEmulator && !published)await page.route('**/__/firebase/init.json',route=>route.fulfill({json:config}))
  page.on('dialog',d=>d.accept())
  await page.goto(spark?base+'account':base)
  const email='invite-'+randomUUID()+'@example.test'
  accounts.set(page,email)
  const password=randomUUID()+'!'
  if(live){
    await button(page,'Войти').click()
    const imported=await operator.auth.importUsers([{uid:randomUUID(),email,emailVerified:true,passwordHash:createHash('sha256').update(password).digest()}],{hash:{algorithm:'SHA256',rounds:1}})
    if(imported.failureCount)throw Error(imported.errors[0].error.message)
    await page.getByLabel('Электронная почта').fill(email)
    await page.getByLabel('Пароль',{exact:true}).fill(password)
    await button(page,'Войти').click()

  }else{
  const {getAuth}=await import('firebase-admin/auth'),{getApps,initializeApp}=await import('firebase-admin/app')
  process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
  const issuer=getAuth(getApps()[0] || initializeApp({projectId:'demo-kampact'}))
  process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
  const {getFirestore}=await import('firebase-admin/firestore')
  const {issueInvitation}=await import('../server/invitations.mjs')
  const {code:invite}=await issueInvitation(issuer,getFirestore(),email)
  await button(page,'Регистрация').click()
  await page.locator('[name=name]').fill('Арман');await page.locator('[name=lastName]').fill('Алтын')
  await page.getByLabel('Код приглашения').fill(invite)
  await page.getByLabel('Подтверждение пароля').fill(password)
  await page.getByRole('checkbox').check()
  await page.getByLabel('Электронная почта').fill(email)
  await page.getByLabel('Пароль',{exact:true}).fill(password)
  await button(page,'Создать аккаунт').click()
  }
  if(!live){await page.getByText('Ссылка для подтверждения отправлена.').waitFor()
  await applyMailCode('update',{oobCode:await mailCode(email,'VERIFY_EMAIL')})
  await page.getByLabel('Электронная почта').fill(email)
  await page.getByLabel('Пароль',{exact:true}).fill(password)
  await button(page,'Войти').click()}
  await page.getByRole('alert').filter({hasText:'Доступ ожидает'}).waitFor()
  execFileSync(process.execPath,['server/grant.mjs',email,scope,role,name,'Тестовый кампус браузеров','1'],{env:{...process.env,KAMPACT_EMULATOR:live?'0':'1',KAMPACT_PROJECT:project}})
  await button(page,'Обновить доступ').click()
  await page.locator('.main-nav').waitFor()
  if(live){
    const r=await fetch(identityBase+'/v1/accounts:signInWithPassword?key='+config.apiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})})
    assert.equal(r.status,200)
    identities.set(page,await r.json())
  }
  return page
}
try {
  const author=await enter('student','Автор приёмки'),peer=await enter('student','Участник приёмки'),admin=await enter('admin','Координатор приёмки')
  const business=await enter('business','Партнёр приёмки')
  const observer=await enter('student','Студент другого кампуса',campus+'-b')
  await observer.locator('.main-nav').getByRole('button',{name:'Проекты',exact:true}).click()
  await observer.locator('.main-nav').getByRole('button',{name:'Global',exact:true}).click()
  await peer.locator('.main-nav').getByRole('button',{name:'Идеи',exact:true}).click()
  await button(author,'Предложить идею').click()
  const form=author.locator('.idea-form')
  await form.locator('[name=title]').fill(title)
  await form.locator('[name=category]').selectOption({index:1})
  await form.locator('[name=description]').fill('Тестовая инициатива для проверки синхронизации.')
  await form.locator('[name=benefit]').fill('Проверка совместной работы кампуса.')
  await form.locator('summary').click()
  const pdf=Buffer.concat([Buffer.from('%PDF-1.4\nAcceptance'),Buffer.alloc(207000)])
  await form.locator('[name=materials]').setInputFiles({name:'plan.pdf',mimeType:'application/pdf',buffer:pdf})
  await button(author,'Опубликовать идею').click()
  await author.locator('.idea-page-title h1').filter({hasText:title}).waitFor()
  await admin.locator('.decision-row').filter({hasText:title}).click()
  const ideaId=new URL(author.url()).hash.split('/').at(-1)
  if(live){
    const prefix='https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/'
    for(const page of [peer,business,observer]){
      for(const path of ['ideas/'+ideaId,'ideas/'+ideaId+'/files/0/chunks/0','memberships/'+identities.get(admin).localId]){
        assert.equal((await fetch(prefix+path,{headers:{Authorization:'Bearer '+identities.get(page).idToken}})).status,403)
      }
    }
    const {download,query}=await import('../server/store.mjs')
    await assert.rejects(()=>download(operator.db,identities.get(peer).localId,ideaId,'0'),err=>err.status===404)
    assert.deepEqual(await query(operator.db,identities.get(observer).localId,'list'),[])
  }
  await admin.locator('.page-tabs').getByRole('button',{name:'Управление',exact:true}).click()
  await button(peer,title).click()
  await button(peer,'Сохранить').click()
  await button(peer,'Сохранено').waitFor()
  const download=peer.waitForEvent('download')
  await peer.getByRole('link',{name:/plan.pdf/}).click()
  const received=await download
  assert.equal(received.suggestedFilename(),'plan.pdf')
  assert.deepEqual(await readFile(await received.path()),pdf)
  // Lose the first HTTP acknowledgement after the server commits the vote.
  const attempts=[]
  if(!spark)await peer.route('**/api/commands',async route=>{
    const payload=route.request().postDataJSON()
    if(payload.command?.action?.type!=='support')return route.continue()
    attempts.push(payload.requestId)
    if(attempts.length===1) {
      const accepted=await route.fetch()
      assert.equal(accepted.status(),200)
      await accepted.dispose()
      return route.abort('failed')
    }
    return route.continue()
  })
  await button(peer,'Поддержать идею').click()
  await button(peer,'Снять поддержку').waitFor()
  if(live){
    const {mutate,query}=await import('../server/store.mjs'),uid=identities.get(peer).localId
    await Promise.all([1,2].map(()=>mutate(operator.db,uid,{type:'act',id:ideaId,action:{type:'support',active:true}},randomUUID())))
    const idea=(await query(operator.db,uid,'list')).find(row=>row.id===ideaId)
    assert.deepEqual(idea.supporters,[uid])
  }
  await peer.waitForFunction(()=>Object.keys(sessionStorage).every(k=>!k.startsWith('kampact.pending.')))
  if(!spark){assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1])}
  await peer.unroute('**/api/commands')
  await author.getByRole('heading',{name:'Поддержка · 1',exact:true}).waitFor()
  await button(peer,'Обсуждения').click()
  await peer.locator('[name=solution]').fill('Проверим реализацию вместе.')
  await button(peer,'Добавить предложение').click()
  await button(author,'Обсуждения').click()
  await author.getByText(/Проверим реализацию вместе/).waitFor()
  await admin.locator('[name=need]').fill('Ресурсы для проверки пилота.')
  await button(admin,'Открыть запрос партнёрам').click()
  await business.locator('.business-request').filter({hasText:title}).locator('textarea').fill('Тестовое предложение ресурсов.')
  await button(business,'Предложить сотрудничество').click()
  await button(admin,'Согласовать участие').click()
  await admin.getByText('Решение по партнёру сохранено',{exact:true}).waitFor()
  const plan=admin.locator('form').filter({has:button(admin,'Согласовать пилот')})
  for (const [name,value] of Object.entries({owner:'Координатор',resources:'Аудитория',budget:'0',dueDate:'2026-12-10',metric:'Участие',unit:'чел.',baseline:'0',target:'2'}))
    await plan.locator('[name='+name+']').fill(value)
  await plan.locator('[name=solution]').selectOption({index:0})
  assert.deepEqual(await plan.locator(':invalid').evaluateAll(nodes=>nodes.map(el=>el.name)),[])
  await button(admin,'Согласовать пилот').click()
  try {await admin.locator('[name=result]').fill('2')} catch(e){console.error('Ответ интерфейса:',await admin.getByRole('alert').allTextContents());throw e}
  await admin.locator('[name=observation]').fill('Измерение в проверочном сценарии.')
  await button(admin,'Записать результат').click()
  await admin.locator('[name=note]:visible').first().fill('Пилот завершён.')
  await button(admin,'Зафиксировать решение').click()
  await button(admin,'Начать масштабирование').waitFor()
  await admin.locator('[name=note]:visible').first().fill('Открыть практику другим кампусам.')
  await button(admin,'Начать масштабирование').click()
  await button(author,'Описание').click()
  await author.locator('.file-status').getByText('Масштабирование',{exact:true}).waitFor()
  await observer.locator('.global-case').filter({hasText:title}).waitFor()
  await peer.reload()
  await peer.locator('.main-nav').waitFor()
  await peer.locator('.identity').click()
  await button(peer,'Выйти из аккаунта').click()
  await button(peer,'Войти').click()
  const email=accounts.get(peer),newPassword=randomUUID()+'!'
  await button(peer,'Забыли пароль?').click()
  await peer.getByLabel('Электронная почта').fill(email)
  await button(peer,'Отправить ссылку').click()
  await peer.getByRole('status').filter({hasText:'придёт ссылка'}).waitFor()
  await applyMailCode('resetPassword',{oobCode:await mailCode(email,'PASSWORD_RESET'),newPassword})
  await button(peer,'Ко входу').click()
  await peer.getByLabel('Электронная почта').fill(email)
  await peer.getByLabel('Пароль',{exact:true}).fill(newPassword)
  await button(peer,'Войти').click()
  await peer.locator('.main-nav').getByRole('button',{name:'Моё',exact:true}).click()
  await peer.locator('.main-nav').getByRole('button',{name:'Сохранённое'}).click()
  await button(peer,title).waitFor()
  await author.reload()
  await author.locator('.file-status').getByText('Масштабирование',{exact:true}).waitFor()
  console.log('PASS:',live?'Реальный Firebase, синтетические аккаунты оператора.':'Эмуляторы, регистрация по приглашению.', 'Пять процессов Chrome, два кампуса, членство, приватность, синхронизация, скачивание, голос, предложение бизнеса, пилот, результат, масштабирование, Global, восстановление пароля и сессии, выход.')
} finally {
  await Promise.all(browsers.map(b=>b.close()))
  await cleanupFixture(campus,[...accounts.values()])
  if(operator)await operator.db.terminate()
}
