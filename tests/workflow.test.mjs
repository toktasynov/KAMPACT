import { repository, seedInitiatives } from '../src/storage.ts'
import { dateLabel, isBudget, formatBudget } from '../src/format.ts'
import { isUntouchedDemo } from '../src/legacyDemo.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { canRead, people, transition } from '../src/initiativeWorkflow.ts'

const [author, peer, admin] = people
const pending = { status: 'submitted', authorId: author.id, published: false, solutions: [], supporters: [], history: [] }
const publish = { type: 'publish', note: 'Проверено' }
const open = transition(pending, admin, publish)

test('only the author and moderator see a pending or unpublished declined initiative', () => {
  for (const item of [pending, transition(pending, admin, { type: 'decline', note: 'Дубликат' })]) {
    assert(canRead(item, author))
    assert(canRead(item, admin))
    assert(!canRead(item, peer))
  }
  assert(canRead(open, peer))
  assert.throws(() => transition(pending, author, publish))
})

test('support is unique per identity and limited to published open initiatives', () => {
  let item = {...open, authorId: 'another-student'}
  for (const person of [author, peer, peer, peer]) item = transition(item, person, { type: 'support' })
  assert.deepEqual(item.supporters, [author.id, peer.id])
  assert.throws(() => transition(pending, peer, { type: 'support' }))
  assert.throws(() => transition(open, admin, { type: 'support' }))
})

test('pilot approval, measurement and final decision are distinct transitions', () => {
  const demanded = transition(open, peer, { type:'support' })
  const proposed = transition(demanded, peer, { type: 'suggest', id: 'one', description: 'Демо-вариант' })
  const pilot = { owner: 'Отдел', unit: 'мест', budget: '0 ₸', dueDate: '2026-12-10', resources: 'Аудитория',
    metric: 'Подсчёт', baseline: 0, target: 5, solutionId: 'one', observation: '' }
  const draft = transition(proposed, admin, { type: 'draft', pilot })
  assert.equal(draft.status, 'review')
  const approved = transition(draft, admin, { type: 'approve', pilot })
  const decide = { type: 'decide', decision: 'implement', note: 'Принято' }
  assert.throws(() => transition(approved, admin, decide))
  const measured = transition(approved, admin, { type: 'measure', observation: 'Демо', result: 0 })
  assert.equal(measured.status, 'decision')
  assert.throws(() => transition(measured, author, decide))
  for (const [decision, status] of [['implement','implemented'], ['refine','review'], ['close','declined']]) {
    const result = transition(measured, admin, { ...decide, decision })
    assert.equal(result.status, status)
    assert.equal(result.pilot.result, 0)
    assert.equal(result.history.at(-1).actor, admin.name)
  }
})

test('community can join and develop a proposal before a separate scaling decision', () => {
  const joined = transition(open, peer, { type: 'join' })
  assert.deepEqual(joined.members, [peer.id])
  assert.deepEqual(transition(joined, peer, { type: 'join' }).members, [])
  for (const kind of ['addition', 'alternative']) {
    const change = transition(joined, peer, { type: 'suggest', kind, id: kind, description: 'Демо' })
    assert.equal(change.solutions[0].kind, kind)
    assert.equal(change.history.at(-1).stage, 'Совместное развитие')
  }
  const scale = { type: 'scale', note: 'Открыть вторую группу' }
  assert.throws(() => transition(open, admin, scale))
  assert.throws(() => transition({ ...open, status: 'implemented' }, peer, scale))
  assert.equal(transition({ ...open, status: 'implemented' }, admin, scale).status, 'scaled')
})

test('votes are independent of review, including zero votes and counts above legacy targets', () => {
  const review=transition(open,admin,{type:'assign',owner:'Координатор',due:'2026-12-10'})
  assert.ok(review.queued)
  const voted=transition({...open,threshold:1,supporters:['s1','s2']},peer,{type:'support',active:true})
  assert.equal(voted.supporters.length,3)
  assert.ok(!voted.queued)
  assert.deepEqual(transition(voted,peer,{type:'support',active:false}).supporters,['s1','s2'])
  assert.throws(()=>transition(open,author,{type:'support'}))
  assert.ok(transition(open,admin,{type:'draft',pilot:{owner:'A'}}).pilot)
  assert.ok(!canRead(transition(open,admin,{type:'decline',note:'Спам'}),peer))
})

test('campus, author and partner permissions are distinct', () => {
  const [, , ,business,otherAdmin,otherStudent]=people
  assert(!canRead(open,otherAdmin))
  assert.throws(()=>transition(open,otherStudent,{type:'support'}))
  assert.throws(()=>transition(open,business,{type:'support'}))
  const fields={title:'Новая идея',category:'Спорт',description:'Тренировки',benefit:'Доступность',location:'',resources:'',estimate:'200'}
  assert.throws(()=>transition(open,peer,{type:'edit',fields}))
  assert.throws(()=>transition({...open,queued:true},author,{type:'edit',fields}))
  const changed=transition({...open,threshold:2,supporters:[peer.id]},author,{type:'edit',fields})
  assert.equal(changed.status,'review')
  assert.equal(changed.supporters.length,0)
  assert(canRead(changed,peer))
  const request=transition({...open,queued:true},admin,{type:'seek',need:'Ракетки'})
  const offered=transition(request,business,{type:'offer',id:'offer',kind:'Инвентарь',description:'Пробный комплект'})
  assert.equal(offered.offers[0].state,'Предложено')
  assert.throws(()=>transition(offered,business,{type:'answer',id:'offer',accept:true}))
  assert.equal(transition(offered,admin,{type:'answer',id:'offer',accept:true}).offers[0].state,'Согласовано')
})

test('retired demo cleanup preserves changed records, contributions and attachments', () => {
  const at = '2026-12-07T13:00:00.000Z'
  const description = 'Выбирать фильмы вместе, устраивать показы после пар и обсуждать их с гостями.'
  const original = {
    id: 'demo-cinema', number: '002', campus: 'north', threshold: 1, title: 'Студенческий киноклуб',
    category: 'Культура', description, benefit: 'Повод познакомиться с людьми с других факультетов через кино.',
    location: '', author: 'Данияр К.', authorId: 'demo-student-b', createdAt: at, status: 'review', published: true,
    members: ['demo-student-b'], supporters: [], cover: '/covers/cinema.jpg',
    solutions: [{ id: 'cinema-proposal', kind: 'author', author: 'Данияр К.', description, createdAt: at }],
    history: [{ status: 'submitted', at, note: 'Предложена идея.' }, { status: 'review', at, note: 'Идея открыта для совместного развития.' }],
  }
  assert.equal(isUntouchedDemo(original), true)
  for (const change of [{ id: 'student-created' }, { estimate: '700' }, { supporters: ['demo-current-student'] },
    { title: 'Изменённое название' }, { materials: [{ name: 'plan.pdf' }] }]) {
    assert.equal(isUntouchedDemo({ ...original, ...change }), false)
  }
})

test('replaying the same vote or membership request preserves history and state', () => {
  for (const type of ['support','join']) {
    const on = transition(open, peer, { type, active:true })
    assert.equal(transition(on, peer, { type, active:true }), on)
    const off = transition(on, peer, { type, active:false })
    assert.equal(transition(off, peer, { type, active:false }), off)
  }
})

test('a submitted contribution or partner offer is not duplicated on retry', () => {
  const suggestion = { type:'suggest', kind:'addition', description:'Текст', id:'one' }
  const suggested = transition(open, peer, suggestion)
  assert.equal(transition(suggested, peer, suggestion), suggested)
  const request = transition({ ...open, queued:true }, admin, { type:'seek', need:'Ресурсы' })
  const offer = { type:'offer', id:'test', kind:'Услуги', description:'Помощь' }
  const offered = transition(request, people[3], offer)
  assert.equal(transition(offered, people[3], offer), offered)
})

test('costs accept zero, grouping and fractions; invalid input cannot change records', () => {
  assert.equal(formatBudget('1 234,50 ₸').replace(/\s/g,' '), '1 234,5 ₸')
  assert.equal(formatBudget('В уточнении'), 'В уточнении')
  for (const v of ['0','15 000 ₸','200.01']) assert(isBudget(v))
  for (const v of ['-5','Infinity','1e20','7.999','1 2','abc']) {
    assert(!isBudget(v))
    assert.throws(()=>transition(open,author,{type:'edit',fields:{title:'t',category:'c',description:'d',benefit:'b',estimate:v}}), /сумму/)
    assert.throws(()=>transition({...open,queued:true},admin,{type:'draft',pilot:{owner:'A',budget:v}}), /бюджет/)
  }
  assert.equal(dateLabel('invalid'),'Дата не указана')
})

test('repository persists one submitted idea on retry and keeps saved data on failed writes or corrupt input', async () => {
  const key = 'kampact.demo.v1'
  const memory = new Map()
  let full = false
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const browser = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} })
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value: {
    getItem: k => memory.get(k) ?? null,
    setItem(k, v) { if (full) throw new DOMException('Full','QuotaExceededError'); memory.set(k, v) },
  } })
  try {
    const idea = { ...structuredClone(seedInitiatives[0]), id:'retry', title:'QA', description:'Проверка', benefit:'Доступность', estimate:'1500' }
    const create = { type:'create', initiative:idea }
    await repository.execute(author, create)
    await repository.execute(author, create)
    assert.equal((await repository.list(author)).filter(i=>i.id===idea.id).length, 1)
    assert((await repository.list(peer)).some(i=>i.id===idea.id))
    const before = memory.get(key)
    await assert.rejects(repository.execute(author, {type:'create',initiative:{...idea,id:'invalid',estimate:'-1'}}), /бюджет/)
    full = true
    await assert.rejects(repository.execute(admin, {type:'act',id:idea.id,action:{type:'reply',note:'Ответ'}}), /Full/)
    assert.equal(memory.get(key), before)
    full = false
    await repository.execute(admin, {type:'act',id:idea.id,action:{type:'reply',note:'Ответ'}})
    assert((await repository.list(peer)).some(i=>i.id===idea.id))
    for (const broken of ['{', '{"rows":[null],"thresholds":{"north":1,"south":1}}']) {
      memory.set(key, broken)
      await assert.rejects(repository.execute(author, create))
      assert.equal(memory.get(key), broken)
    }
  } finally {
    if (browser) Object.defineProperty(globalThis, 'navigator', browser)
    else delete globalThis.navigator
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  }
})

test('interest, pilot reservations and observed attendance have independent counts',()=>{
  const row={...open,published:true,solutions:[{id:'s'}]}
  const interest=transition(row,peer,{type:'interest',active:true})
  assert.equal(transition(interest,peer,{type:'interest',active:true}),interest)
  assert.deepEqual(interest.supporters,[])
  const pilot=transition(interest,admin,{type:'approve',pilot:{solutionId:'s',owner:'Команда',resources:'Зал',budget:'0',startDate:'2026-12-10',dueDate:'2026-12-23',metric:'Посещения',unit:'чел.',baseline:0,target:2,capacity:1}})
  const joined=transition(pilot,peer,{type:'enrol',active:true})
  assert.equal(transition(joined,peer,{type:'enrol',active:true}),joined)
  assert.throws(()=>transition(joined,author,{type:'enrol',active:true}),/места/)
  assert.deepEqual(transition(joined,peer,{type:'enrol',active:false}).registrations,[])
  const measured=transition(joined,admin,{type:'measure',result:3,attendance:3,observation:'Подсчёт завершён'})
  assert.equal(measured.pilot.attendance,3)
  assert.equal(measured.pilot.spent,undefined)
})
test('only a campus administrator can implement directly with an outcome and resources',()=>{
  const direct={type:'direct',note:'Открыт зал',resources:'Помещение',owner:'Библиотека',cost:'0'}
  assert.throws(()=>transition(open,peer,direct))
  const hold=transition(open,admin,{type:'pause',note:'Помещение на ремонте'})
  assert.throws(()=>transition(hold,admin,direct))
  const ready=transition(hold,admin,{type:'resume',note:'Помещение доступно'})
  assert.equal(transition(ready,admin,direct).status,'implemented')
  assert.throws(()=>transition(ready,admin,{...direct,note:''}))
})
