// Real Chrome, isolated browser storage; no production or cloud writes.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
const base='http://127.0.0.1:5185/',folder='design-review/defense'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const ctx=await browser.newContext({viewport:{width:1440,height:950}})
const p=await ctx.newPage(),errors=[],network=[]
p.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
p.on('pageerror',e=>errors.push(e.message))
p.on('request',r=>{if(/firestore.googleapis|identitytoolkit|\/api\//.test(r.url()))network.push(r.url())})
p.on('dialog',d=>d.accept())
p.setDefaultTimeout(5500)
const button=name=>p.getByRole('button',{name,exact:true})
const go=async path=>{await p.goto(base+'#demo'+path);await p.waitForTimeout(160)}
const role=async name=>{
 if(p.viewportSize().width<=800)await p.locator('.mobile-menu').click()
 await p.locator('.local-picker > button').click()
 await p.locator('.local-options').getByRole('button',{name,exact:true}).click()
 await p.waitForTimeout(180)
}
const shot=async name=>{
 for(const width of [390,1440]){
  await p.setViewportSize({width,height:width===390?844:950})
  await p.waitForTimeout(260)
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.screenshot({path:folder+'/'+name+'-'+width+'.png'})
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow '+width)
 }
}
const fill=async (form,fields)=>{for(const [name,value] of Object.entries(fields))await form.locator('[name="'+name+'"]').fill(value)}
const manage=async id=>{await go('/'+id+'?tab=manage')}
const scale=async note=>{await p.locator('form').filter({has:button('Начать масштабирование')}).locator('textarea').fill(note);await button('Начать масштабирование').click()}
const measure=async()=>{
 const form=p.locator('form').filter({has:button('Записать результат')})
 await fill(form,{result:'12',attendance:'12',repeats:'4',spent:'0',observation:'Демонстрационное наблюдение: места востребованы после обеда.'})
 await button('Записать результат').click()
 await p.locator('textarea[name=note]').fill('Сохранить формат и пересмотреть часы работы после сессии.')
 await button('Зафиксировать решение').click()
}
const approve=async()=>{
 const form=p.locator('form').filter({has:button('Согласовать пилот')})
 await fill(form,{owner:'Координатор кампуса',place:'Читальный зал',startDate:'2026-12-10',dueDate:'2026-12-23',resources:'Аудитория и дежурный',budget:'0',metric:'Подсчёт посещений',unit:'человек',baseline:'0',target:'15'})
 await button('Согласовать пилот').click()
 await button('Записать результат').waitFor()
}
try{
 await go('');await p.locator('.featured-file').waitFor()
 await shot('guest')
 for(const width of [320,768,1024,1920]){
  await p.setViewportSize({width,height:850});await p.waitForTimeout(300)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'home overflow '+width)
 }
 await button('Предложить идею').click();await button('Выбрать студента').click();await shot('student')
 await go('/view/campus');await shot('campus');await go('/view/feed');await shot('catalog')
 await go('/demo-quiet');await button('Поддержать идею').click();await button('Снять поддержку').waitFor()
 await button('Планирую пользоваться').click();await button('Отозвать интерес').waitFor();await shot('dossier')
 await go('/new');await shot('create')
 await fill(p.locator('.idea-form'),{title:'Тихие часы в библиотеке',description:'Выделить столы для индивидуальной работы после занятий.'})
 await p.locator('select[name=category]').selectOption('Пространства')
 await button('Сохранить черновик').click();await go('/view/mine')
 await p.getByText('Тихие часы в библиотеке',{exact:true}).first().waitFor()
 await button('Тихие часы в библиотеке').click()
 await button('Опубликовать идею').click();await p.locator('.idea-page-title h1').waitFor()
 const id=p.url().split('#demo/')[1]
 await go('/view/feed');await button('Тихие часы в библиотеке').waitFor()
 await role('Администратор университета');await shot('university')
 await manage(id)
 const similar=p.locator('form').filter({has:button('Связать')});await similar.locator('select').selectOption('demo-quiet');await button('Связать').click()
 await approve()
 await role('Студент №1 · Алия С.');await go('/view/inProgress');await shot('active')
 await go('/'+id);await button('Записаться на испытание').click();await button('Отменить запись').click();await button('Записаться на испытание').click()
 await p.reload();await button('Отменить запись').waitFor()
 await go('/view/profile');await shot('profile')
 await role('Администратор университета');await manage(id);await measure();await scale('Поделиться режимом тихих часов и расписанием.')
 await go('/view/library');await shot('results')
 await go('/view/global');await button('Открыть кабинет другого демо-кампуса · Юг').click();await go('/view/global')
 await shot('global');await button('Предложить своему кампусу').click();await button('Предложено в вашем кампусе').waitFor()
 await role('Партнёр');await shot('partner')
 await p.locator('textarea[name=description]').fill('Демо: одна станция на две недели, обслуживание и возврат у входа.')
 await button('Предложить сотрудничество').click();await p.getByText('Предложено',{exact:true}).waitFor()
 await role('Администратор университета');await manage('demo-power');await button('Согласовать участие').click();await approve();await measure()
 await manage('demo-quiet');await p.locator('[name=choice]').selectOption('direct')
 await fill(p.locator('form').filter({has:button('Сохранить решение')}),{owner:'Библиотека',resources:'Читальный зал',cost:'0'})
 await p.locator('form').filter({has:button('Сохранить решение')}).locator('[name=note]').fill('Аудитория выделена для самостоятельной работы.')
 await button('Сохранить решение').click();await button('Начать масштабирование').waitFor()
 await role('Студент №1 · Алия С.');await go('/new')
 await fill(p.locator('.idea-form'),{title:'Повторное предложение',description:'Учебная запись для проверки отказа.'})
 await p.locator('[name=category]').selectOption('Другое');await button('Опубликовать идею').click();await p.locator('.idea-page-title h1').waitFor()
 const duplicate=p.url().split('#demo/')[1];await role('Администратор университета');await manage(duplicate);await p.locator('[name=choice]').selectOption('decline')
 await p.locator('form').filter({has:button('Сохранить решение')}).locator('[name=note]').fill('Идентичное предложение уже внедрено.')
 await button('Сохранить решение').click();await go('/'+duplicate+'?tab=history');await p.getByText(/Идентичное предложение уже внедрено/).waitFor()
 await role('Гость');await go('/'+duplicate);await p.getByRole('heading',{name:'Идея недоступна'}).waitFor()
 await role('Студент №1 · Алия С.');await go('/view/settings');await button('Тёмная').click()
 await go('');await shot('dark');await p.setViewportSize({width:390,height:844})
 await p.locator('.mobile-menu').click();await p.locator('.local-picker > button').click();await p.waitForTimeout(250)
 await p.screenshot({path:folder+'/switcher-390.png'})
 await p.locator('.local-options').getByRole('button',{name:'Студент №1 · Алия С.',exact:true}).click()
 for(const lang of ['kk','en','ru']){await p.locator('.language-menu').selectOption(lang);await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),lang)}
 await p.evaluate(async()=>{await navigator.serviceWorker.ready})
 await ctx.setOffline(true);await p.reload();await p.getByText('Без интернета · изменения сохраняются в этом браузере.').waitFor();await go('/view/library');await p.locator('.journal-title').first().waitFor()
 assert.deepEqual(errors,[]);assert.deepEqual(network,[])
 console.log('A/B/C, draft, direct implementation, pilot registration, persistent roles, trilingual mobile navigation, offline reload: passed')
}finally{await browser.close()}
