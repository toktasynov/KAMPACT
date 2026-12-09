import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base = new URL(process.argv[2] || 'http://127.0.0.1:5185/')
const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
const page = await context.newPage()
const names = ['Гость', 'Студент №1 · Алия С.', 'Студент №2 · Данияр К.', 'Администратор университета', 'Партнёр']
const ids = ['guest', 'demo-current-student', 'demo-student-b', 'demo-admin', 'demo-company']
const title = 'Проверка двух студенческих профилей'
const button = name => page.getByRole('button', { name, exact: true })
const route = async path => { await page.goto(new URL('#demo' + path, base).href) }
const rows = () => page.evaluate(() => JSON.parse(localStorage.getItem('kampact.demo.v1') || '{"rows":[]}').rows)
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.on('dialog', dialog => dialog.accept())
page.setDefaultTimeout(7000)

async function choose(i) {
  if (page.viewportSize().width <= 800) await page.locator('.mobile-menu').click()
  await page.locator('.local-picker > button').click()
  const options = page.locator('.local-options button[aria-pressed]')
  assert.deepEqual(await options.allTextContents(), names)
  await options.nth(i).click()
  await page.waitForFunction(expected => localStorage.getItem('kampact.demo.profile') === expected, ids[i])
}

async function fillIdea(name) {
  await route('/new')
  await page.locator('[name=title]').fill(name)
  await page.locator('textarea[name=description]').fill('Синтетический пример в изолированном демобраузере.')
  await page.locator('select[name=category]').selectOption('Пространства')
}

try {
  await route('')
  await button('Гость').waitFor()
  for (const i of [1, 2, 3, 4, 0, 1]) await choose(i)
  await fillIdea(title)
  await button('Опубликовать идею').click()
  await page.getByRole('heading', { name: title, exact: true }).waitFor()
  const originals = (await rows()).filter(i => i.title !== title)
  const created = (await rows()).find(i => i.title === title)
  assert.equal(created.authorId, ids[1])
  assert.equal(created.published, true)
  await page.locator('.save-idea').click()
  await page.locator('.save-idea[aria-pressed=true]').waitFor()
  await fillIdea('Личный черновик Алии')
  await button('Сохранить черновик').click()
  await page.locator('.idea-form').waitFor({state:'hidden'})
  await route('/view/mine')
  await page.getByText('Личный черновик Алии', {exact:true}).first().waitFor()

  await choose(2)
  await route('/view/mine')
  await page.locator('.personal-stack').waitFor()
  assert.equal(await button('Личный черновик Алии').count(), 0)
  assert.equal(await button(title).count(), 0)
  const recent = await page.evaluate(ids => ids.slice(1, 3).map(id => {
    const key = JSON.stringify(['kampact.recent', false, 'north', 'student', id])
    return JSON.parse(sessionStorage.getItem(key) || '[]')
  }), ids)
  assert.ok(recent[0].includes(created.id))
  assert.ok(!recent[1].includes(created.id))
  await route('/' + created.id)
  await page.locator('.save-idea[aria-pressed=false]').waitFor()
  await page.locator('[data-action=vote]').click()
  await page.locator('[data-action=vote][aria-pressed=true]').waitFor()
  assert.deepEqual((await rows()).find(i => i.id === created.id).supporters, [ids[2]])
  await page.reload()
  await page.locator('[data-action=vote][aria-pressed=true]').waitFor()
  await page.locator('[data-action=vote]').click()
  await page.locator('[data-action=vote][aria-pressed=false]').waitFor()
  await page.locator('[data-action=vote]').click()
  await page.locator('[data-action=vote][aria-pressed=true]').waitFor()

  await route('/demo-late-library')
  const enrol = page.locator('[data-action=enrol]')
  await enrol.waitFor()
  const enrolled = (await rows()).find(i => i.id === 'demo-late-library').registrations || []
  if (!enrolled.includes(ids[2])) await enrol.click()
  await button('Отменить запись').waitFor()
  await choose(1)
  await route('/demo-late-library')
  assert.equal(await enrol.textContent(), enrolled.includes(ids[1]) ? 'Отменить запись' : 'Записаться на испытание')
  await route('/' + created.id)
  await page.locator('.save-idea[aria-pressed=true]').waitFor()
  assert.equal(await page.locator('[data-action=vote]').count(), 0)
  await choose(3)
  await route('/' + created.id + '?tab=manage')
  await page.getByRole('heading', { name: title, exact: true }).waitFor()
  assert.deepEqual((await rows()).find(i => i.id === created.id).supporters, [ids[2]])

  // Exercise the existing moderation path for old pending records, only in this fresh browser.
  const pendingId = await page.evaluate(id => {
    const state = JSON.parse(localStorage.getItem('kampact.demo.v1'))
    const sample = structuredClone(state.rows.find(i => i.id === id))
    Object.assign(sample, { id: crypto.randomUUID(), authorId: 'demo-fixture-author', author: 'Демо-автор', title: 'Проверка очереди модерации', status: 'submitted', published: false, supporters: [], history: [] })
    state.rows.push(sample)
    localStorage.setItem('kampact.demo.v1', JSON.stringify(state))
    return sample.id
  }, created.id)
  await page.reload()
  await route('/' + pendingId + '?tab=manage')
  await page.locator('[name=choice]').selectOption('publish')
  await page.locator('form').filter({ has: button('Сохранить решение') }).locator('[name=note]').fill('Проверено в локальном демо.')
  await button('Сохранить решение').click()
  await page.waitForFunction(id => JSON.parse(localStorage.getItem('kampact.demo.v1')).rows.find(i => i.id === id)?.published, pendingId)
  await choose(2)
  await route('/' + pendingId)
  await button('Поддержать идею').click()
  await page.locator('[data-action=vote][aria-pressed=true]').waitFor()
  await choose(1)
  await route('/' + pendingId)
  await button('Поддержать идею').click()
  await page.locator('[data-action=vote][aria-pressed=true]').waitFor()
  const finalRows = await rows()
  assert.deepEqual(finalRows.find(i => i.id === pendingId).supporters.sort(), [ids[1], ids[2]].sort())
  assert.ok(originals.length > 0 && originals.every(i => finalRows.some(x => x.id === i.id)))
  await page.setViewportSize({width:390, height:844})
  for (const i of [0, 1, 2, 3, 4, 2]) await choose(i)
  await page.reload()
  await route('/view/profile')
  await page.getByText('Данияр К.', {exact:true}).first().waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  assert.deepEqual(errors, [])
  console.log('Five profiles on desktop/mobile, two students, publication, moderation of pending records, votes, personal data, pilot and reload: passed.')
} finally {
  await browser.close()
}
