import { campusAnalytics } from '../src/features/admin/campusAnalytics.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { people, transition } from '../src/initiativeWorkflow.ts'
import { seedInitiatives, repository } from '../src/storage.ts'
import {
  emptyPersonal,
  readPersonal,
  changePersonal,
  personalKey,
  setMembership,
  notifications,
  searchIdeas,
  publicationDate,
} from '../src/features/personal/personalData.ts'

const [author, peer, admin, company] = people
const seed = seedInitiatives[0]
const filters = { search: '', category: '', stage: '', since: '', order: 'new' }
test('new demo files keep earlier projects, occupied numbers, votes and matching user proposals intact', async () => {
  const existing={...structuredClone(seed),number:'008',supporters:[peer.id],title:'Моя редакция проекта'}
  const own={...structuredClone(seed),id:'original-student-record',number:'003',title:'Учебные столы во дворе'}
  const original=JSON.stringify({rows:[existing,own],thresholds:{north:4,south:2}})
  let stored=original
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>stored,setItem:(_,value)=>{stored=value}}})
  try {
    const rows=await repository.list(admin)
    assert.equal(rows.length,9)
    assert.equal(new Set(rows.map(i=>i.number)).size,rows.length)
    assert.equal(rows.filter(i=>i.title===own.title).length,1)
    assert.equal(rows.find(i=>i.title===own.title).id,own.id)
    assert.equal(rows.find(i=>i.id===existing.id).number,'008')
    assert.deepEqual(rows.find(i=>i.id===existing.id).supporters,[peer.id])
    assert.equal(stored,original)
    await repository.execute(author,{type:'act',id:'demo-late-library',action:{type:'enrol',active:true}})
    const after=await repository.list(admin)
    assert.deepEqual(after.map(i=>[i.id,i.number]),rows.map(i=>[i.id,i.number]))
    assert.deepEqual(after.find(i=>i.id==='demo-late-library').registrations,[peer.id,author.id])
    assert.equal(JSON.parse(stored).thresholds.north,4)
  } finally {
    if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor)
    else delete globalThis.localStorage
  }
})
test('publication filters use moderation events and sort without changing the input', () => {
  const pending = { ...seed, id: 'p', status: 'submitted', queued: false, published: false, history: [] }
  const open = transition(pending, admin, { type: 'publish', note: 'Одобрено' })
  assert.equal(publicationDate(pending), '')
  assert.equal(publicationDate(open), open.history[0].at)
  const rows = [seed, { ...open, threshold: 3, supporters: [peer.id] }]
  assert.equal(searchIdeas(rows, { ...filters, order: 'popular' })[0].id, 'p')
  assert.equal(rows[0].id, seed.id)
  assert.equal(searchIdeas(rows, { ...filters, category: 'Экология' }).length, 0)
  assert.equal(searchIdeas(rows, { ...filters, stage: 'Сбор голосов' }).length, 1)
  assert.equal(searchIdeas(rows, { ...filters, search: 'оборудованием', since: '2099-01-01' }).length, 0)
})
test('inbox uses distinct, stable real events and respects visibility and identity', () => {
  const row = transition(seed, admin, { type: 'reply', note: 'Ответ автора решения' })
  const entries = notifications([row], author)
  assert.equal(entries[0].event.note, 'Ответ автора решения')
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length)
  assert.deepEqual(notifications([row], peer), [])
  assert.deepEqual(
    notifications([{ ...row, published: false, authorId: peer.id, members: [author.id] }], author),
    [],
  )
  assert.equal(
    notifications([transition(row, admin, { type: 'reply', note: 'Ещё один ответ' })], author)[1].id,
    entries[0].id,
  )
})
test('personal records isolate drafts, bookmarks and read markers; a failed write preserves previous values', async () => {
  const memory = new Map()
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) },
  })
  try {
    const draft = { id: 'd1', at: '2026-12-07', fields: { title: 'Моя идея' } }
    await changePersonal(author, (d) => ({
      ...d,
      saved: setMembership(d.saved, 'id', true),
      drafts: [draft],
      read: ['event'],
    }))
    await changePersonal(author, (d) => ({ ...d, saved: setMembership(d.saved, 'id', true) }))
    assert.deepEqual(readPersonal(author).saved, ['id'])
    assert.deepEqual(readPersonal(peer), emptyPersonal())
    memory.set(personalKey(author), '{')
    await assert.rejects(changePersonal(author, () => emptyPersonal()))
    assert.equal(memory.get(personalKey(author)), '{')
  } finally {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage)
    else delete globalThis.localStorage
  }
})
test('business projections expose own offers and measured results of an approved participation', async () => {
  const row = {
    ...seed,
    status: 'implemented',
    pilot: { ...seed.pilot, result: 2, unit: 'мин' },
    offers: [
      { id: 'own', businessId: company.id, kind: 'Услуги', description: 'Помощь', state: 'Согласовано' },
      { id: 'other', businessId: 'other', description: 'Чужое', state: 'Предложено' },
    ],
  }
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => JSON.stringify({ rows: [row], thresholds: { north: 1, south: 1 } }) },
  })
  try {
    const [item] = await repository.list(company)
    assert.deepEqual(
      item.offers.map((o) => o.id),
      ['own'],
    )
    assert.match(item.participationResult, /2 мин/)
    assert.deepEqual(item.history, [])
  } finally {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage)
    else delete globalThis.localStorage
  }
})
test('analytics separates draft plans from approved spending and computes time only for dated pairs', () => {
  const start = '2026-12-01T00:00:00Z',
    end = '2026-12-03T00:00:00Z'
  assert.equal(campusAnalytics([seed]).budget, 0)
  const approved = {
    ...seed,
    status: 'implemented',
    pilot: { ...seed.pilot, budget: '20 500,50' },
    history: [
      { at: start, status: 'review', stage: 'Передано на рассмотрение' },
      { at: end, status: 'review', stage: 'Согласование' },
      { at: end, status: 'pilot' },
    ],
  }
  const stats = campusAnalytics([seed, approved])
  assert.equal(stats.budget, 20500.5)
  assert.equal(stats.samples, 1)
  assert.equal(stats.days, 2)
  assert.equal(stats.implemented, 1)
})

test('impact comparisons handle zero, missing, worsening and unchanged readings',async()=>{
  const {compare,demand,decisionReason}=await import('../src/features/initiatives/impactData.ts')
  assert.deepEqual(compare({baseline:12,result:6}),{delta:-6,percent:-50})
  assert.deepEqual(compare({baseline:2,result:0}),{delta:-2,percent:-100})
  assert.deepEqual(compare({baseline:3,result:3}),{delta:0,percent:0})
  assert.deepEqual(compare({baseline:0,result:5}),{delta:5,percent:undefined})
  assert.deepEqual(compare({baseline:2}),{})
  assert.deepEqual(compare({baseline:-2,result:-1}),{delta:1,percent:undefined})
  assert.deepEqual(compare({baseline:4,result:NaN}),{})
  const row={...seed,supporters:['s','s'],interested:[],registrations:['r'],pilot:{attendance:0}}
  assert.deepEqual(demand(row,true).map(([,n])=>n),[1,0,1,0])
  assert.deepEqual(demand({...seed,supporters:[]},false).map(([,n])=>n),[0,undefined,undefined,undefined])
  assert.equal(decisionReason({...seed,status:'declined',history:[]}),undefined)
})

test('existing personal edits are never upgraded to an impact fixture',async()=>{
  const {upgradeImpactExample}=await import('../src/demoCases.ts')
  const current=seedInitiatives.find(i=>i.id==='demo-courtyard')
  const original=Object.fromEntries(Object.entries(current).filter(([key])=>!['evaluations','pilot','queued','registrations','interested','decisionNote'].includes(key)))
  Object.assign(original,{history:current.history.slice(0,1),supporters:[],status:'review',number:'035',threshold:4})
  const upgraded=upgradeImpactExample(original)
  assert.equal(upgraded.status,'scaled')
  assert.equal(upgraded.number,'035')
  assert.equal(upgraded.threshold,4)
  for(const patch of [{benefit:'Changed'},{supporters:['mine']},{relatedIds:['my-id']}]) {
    const edited={...original,...patch}
    assert.equal(upgradeImpactExample(edited),edited)
  }
})
