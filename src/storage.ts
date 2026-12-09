import { canRead, demoThreshold, inReview, sameCampus, transition, type Person, type Action } from './initiativeWorkflow.ts'
import type { Campus, Initiative } from './types'

import { isBudget } from './format.ts'
import { isUntouchedDemo } from './legacyDemo.ts'
import type { Measurement } from "./features/initiatives/impactData"
import { campusDemoCases, upgradeImpactExample } from './demoCases.ts'

const STORAGE_KEY = 'kampact.demo.v1'


const date = '2026-12-07T09:00:00.000Z'
const quietCreated = '2026-12-08T08:00:00Z'

export const seedInitiatives: Initiative[] = [
  {
    id:'demo-power', number:'001', campus:'north', title:'Станция аренды пауэрбанков',category:'Технологии',
    description:'Разместить у входа одну станцию проката. Условия возврата и стоимость аренды должны быть видны до выдачи устройства.',
    benefit:'Можно зарядить телефон по дороге на следующую пару.',location:'Вход в учебный корпус',
    queued:true,reviewOwner:'Координатор кампуса',partnerNeed:'Для ограниченного запуска нужны станция, обслуживание и прозрачные условия проката.',
    author:'Алия С.',authorId:'demo-current-student',published:true,createdAt:date,status:'review',supporters:[],
    solutions:[{id:'power-plan',kind:'author',author:'Алия С.',description:'Начать с одной станции у входа.',createdAt:date}],
    history:[{status:'review',at:date,note:'Демо-предложение опубликовано.'},{status:'review',stage:'Запрос партнёрам',at:date,note:'Открыт запрос на оборудование и условия обслуживания.'}],
  },
  {
    id:'demo-quiet',number:'002',campus:'north',title:'Тихая учебная зона',category:'Пространства',
    description:'Открыть свободную аудиторию для самостоятельной работы между парами. В течение двух недель проверить, в какие часы востребованы места.',
    benefit:'Место для сосредоточенной работы без бронирования.',location:'Читальный зал',
    author:'Данияр К.',authorId:'demo-student-b',published:true,createdAt:quietCreated,status:'review',supporters:[],
    solutions:[{id:'quiet-plan',kind:'author',author:'Данияр К.',description:'Выделить тихую аудиторию на две недели.',createdAt:quietCreated}],
    pilot:{owner:'Команда библиотеки',startDate:'2026-12-10',dueDate:'2026-12-23',place:'Читальный зал',resources:'Аудитория, столы и дежурный библиотекарь',budget:'0',metric:'Ручной подсчёт посетителей за две недели',unit:'человек',baseline:0,target:20,solutionId:'quiet-plan',observation:''},
    history:[{status:'review',at:'2026-12-08T08:00:00Z',note:'Опубликована идея тихой зоны.'},{status:'review',at:'2026-12-08T10:00:00Z',stage:'Оценка',note:'Демо-план на две недели подготовлен к согласованию.'}],
  },
  ...campusDemoCases,
]

export type GlobalCase = Pick<Initiative,'id'|'title'|'category'|'description'|'benefit'|'campus'> & {cost:string; result:string; lesson:string;resources?:string;recommendation?:string;actualCost?:boolean;number?:string;measurement?:Measurement;decision?:string;context?:string;adaptations?:{campus:string;status:Initiative['status']}[]}
type State = { rows: Initiative[]; thresholds: Record<Campus, number> }
const initialState = (): State => ({ rows:structuredClone(seedInitiatives), thresholds:{north:demoThreshold,south:demoThreshold} })

function readLocal(): State {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === null) return initialState()
  let parsed: Initiative[] | State
  try { parsed = JSON.parse(stored) }
  catch { throw new Error('Не удалось прочитать сохранённые идеи. Исходные записи сохранены.') }
  if (!parsed || typeof parsed !== 'object') throw new Error('Некорректный формат сохранённых записей.')
  const {rows, thresholds} = Array.isArray(parsed) ? {rows:parsed, thresholds:initialState().thresholds} : parsed
  if (!Array.isArray(rows) || !thresholds || ![thresholds.north, thresholds.south].every(n => Number.isSafeInteger(n) && n > 0) || !rows.every(row => row && typeof row.id === 'string' && typeof row.title === 'string'
      && typeof row.createdAt === 'string' && typeof row.category === 'string' && typeof row.author === 'string'
      && Array.isArray(row.history) && row.history.every(h => h && typeof h.note === 'string' && typeof h.at === 'string')
      && Array.isArray(row.solutions) && row.solutions.every(s => s && typeof s.description === 'string')
      && Array.isArray(row.supporters) && (!row.members || Array.isArray(row.members))
      && (!row.materials || (Array.isArray(row.materials) && row.materials.every(m => m && typeof m.name === 'string' && typeof m.url === 'string')))
      && (!row.offers || (Array.isArray(row.offers) && row.offers.every(o => o && typeof o.description === 'string')))))
    throw new Error('Не удалось прочитать сохранённые идеи. Исходные записи сохранены.')
  const sources = new Set(rows.map(row => row.sourceId).filter(Boolean))
  const retained = rows.filter(row => sources.has(row.id) || !isUntouchedDemo(row))
  let removedFixtureVotes = false
  const migrated = retained.map((record): Initiative => {
    let item = record.id === 'demo-001' && record.title === 'Не хватает мест для зарядки'
      ? { ...record, title: 'Зона зарядки между парами' } : record
    if(item.id==='demo-quiet' && item.createdAt===quietCreated) {
      const original=seedInitiatives.find(i=>i.id==='demo-quiet')!.solutions[0]
      item={...item,solutions:item.solutions.map(s=>s.id===original.id && s.author===original.author &&
        s.kind===original.kind && s.description===original.description && s.createdAt===date ? {...s,createdAt:quietCreated} : s)}
    }
    if (item.id === 'demo-001') {
      const supporters = item.supporters.filter(id => !['demo-student-1', 'demo-student-2', 'demo-student-3'].includes(id))
      if (supporters.length !== item.supporters.length) {
        removedFixtureVotes = true
        item = { ...item, supporters, queued: item.queued || (item.status === 'review' && inReview(item)) }
      }
    }
    if (item.published !== undefined) return upgradeImpactExample(item)
    const legacyPilot = ['pilot', 'decision'].includes(item.status)
    const authorId = item.author === 'Вы' || item.id === 'demo-001' ? 'demo-current-student' : item.authorId
    return {
      ...item, authorId, author: item.author === 'Вы' ? 'Алия С.' : item.author,
      solutions: item.solutions.map(solution => ({ ...solution, author: solution.author === 'Вы' ? 'Алия С.' : solution.author })),
      published: item.status !== 'submitted' && item.history.some(entry => ['review', 'pilot', 'implemented'].includes(entry.status)),
      // Older active pilots had no approval event. Keep their plan and require explicit approval.
      status: legacyPilot ? 'review' : item.status,
      history: legacyPilot ? [...item.history, {
        status: 'review', at: new Date().toISOString(),
        note: 'Архивный план перенесён для явного согласования пилота.',
      }] : item.history,
    }
  })
  // Keep existing IDs, numbers and edits. A user's version of a new example takes precedence.
  for(const example of seedInitiatives){
    const equivalent=campusDemoCases.includes(example) && migrated.some(row=>(row.campus ?? 'north')===example.campus && row.title.trim().toLowerCase()===example.title.toLowerCase())
    if(!equivalent && !migrated.some(row=>row.id===example.id)){
      migrated.push({...structuredClone(example), number:nextNumber(migrated,{campus:'north'} as Person)})
    }
  }
  const state = {rows:migrated.map(item=>({...item,campus:item.campus ?? 'north', threshold:item.threshold ?? thresholds[item.campus ?? 'north']})), thresholds}
  if (Array.isArray(parsed) || retained.length !== rows.length || removedFixtureVotes) localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state

}

export type Command =
  | { type: 'create'; initiative: Initiative }
  | { type: 'act'; id: string; action: Action }
  | { type: 'reset' }
  | { type: 'threshold'; value: number }
  | { type: 'adopt'; source: string }

export function visible(rows: Initiative[], person: Person): Initiative[] {
  const items = rows.filter(i=>canRead(i,person))
  if (person.role !== 'business') return items
  return items.map(i=>({id:i.id,number:i.number,title:i.title,category:i.category,location:'',author:'',createdAt:i.createdAt,
    status:i.status,queued:i.status==='review' && inReview(i),published:true,campus:i.campus,partnerNeed:i.partnerNeed,offers:i.offers?.filter(o=>(o.businessId ?? 'demo-company')===person.id),
    publishedAt:i.publishedAt, publicVotes:i.supporters.length,
    participationResult:i.offers?.some(o=>(o.businessId ?? 'demo-company')===person.id && o.state==='Согласовано') && ['implemented','scaled'].includes(i.status)
      ? [i.pilot?.result != null && [i.pilot.result,i.pilot.unit].filter(v=>v!=null).join(' '),i.pilot?.observation,i.decisionNote].filter(Boolean).join(' · ') : undefined,
    benefit:i.benefit,description:i.description || i.suggestedSolution,
    supporters:[],solutions:[],history:[]}))
}

function nextNumber(rows: Initiative[], person: Person) {
  const numbers=rows.filter(i=>sameCampus(i,person) && /^\d+$/.test(i.number)).map(i=>Number(i.number))
  return String(Math.max(0,...numbers)+1).padStart(3,'0')
}

export interface InitiativeRepository {
  threshold(person: Person): Promise<number>
  global(person: Person): Promise<GlobalCase[]>
  list(person: Person): Promise<Initiative[]>
  execute(person: Person, command: Command): Promise<Initiative[]>
}

async function withStorage<T>(operation: () => T): Promise<T> {
  return navigator.locks ? navigator.locks.request(STORAGE_KEY, operation) : operation()
}

export const repository: InitiativeRepository = {
  async threshold(person) { return withStorage(()=>readLocal().thresholds[person.campus]) },
  async global(person) {
    if (person.role === 'business') return []
    return withStorage(()=>{const rows=readLocal().rows;return rows.filter(i => i.published && i.status === 'scaled').map(i=>({
      id:i.id, number:i.number, title:i.title, category:i.category, campus:i.campus, context:canRead(i,person)?i.problem:undefined, decision:canRead(i,person)?i.decisionNote:undefined,
      measurement:i.pilot && {metric:i.pilot.metric,unit:i.pilot.unit,baseline:i.pilot.baseline,target:i.pilot.target,result:i.pilot.result,startDate:i.pilot.startDate,dueDate:i.pilot.dueDate,observation:i.pilot.observation,decision:i.pilot.decision},
      adaptations:rows.filter(a=>a.sourceId===i.id && (canRead(a,person) || (a.published && a.status==="scaled"))).map(a=>({campus:a.campus ?? "north",status:a.status})), description:i.description||i.suggestedSolution, benefit:i.benefit,
      resources:i.implementation?.resources || i.pilot?.resources,recommendation:i.history.slice().reverse().find(e=>e.status==='scaled')?.note, actualCost:!!i.implementation || i.pilot?.spent!=null,
      cost:i.implementation ? i.implementation.cost : i.pilot?.spent!=null ? String(i.pilot.spent) : i.pilot?.budget ?? 'Не указана', result:i.pilot?.result == null ? i.decisionNote || 'Не измерено' : `${i.pilot.result} ${i.pilot.unit ?? ''}`,
      lesson:i.pilot?.observation || i.decisionNote || 'Пока без наблюдения',
    }))})
  },
  async list(person) {
    const read = () => visible(readLocal().rows,person)
    return withStorage(read)
  },
  async execute(person, command) {
    const save = () => {
      const state = readLocal()
      let next = state.rows
      if (command.type === 'reset') {
        if (person.role !== 'admin') throw new Error('Сброс доступен ответственному.')
        next = [...next.filter(i=>!sameCampus(i,person)),...initialState().rows.filter(i=>sameCampus(i,person))]
        state.thresholds[person.campus] = demoThreshold
      } else if (command.type === 'threshold') {
        throw new Error('Настройка порога больше не используется.')
      } else if (command.type === 'adopt') {
        const source = next.find(i=>i.id === command.source && i.published && i.status === 'scaled' && !sameCampus(i,person))
        if (!source || person.role !== 'admin' || next.some(i=>sameCampus(i,person) && i.sourceId === source.id)) throw new Error('Практика недоступна или уже перенесена.')
        const at = new Date().toISOString()
        const description = source.description || source.suggestedSolution || source.title
        next.unshift({id:makeId(), number:nextNumber(next,person), sourceId:source.id,campus:person.campus, threshold:state.thresholds[person.campus],
          title:source.title,category:source.category,description,benefit:source.benefit,location:'',author:person.name,authorId:person.id,createdAt:at,
          published:false,status:'submitted',supporters:[],solutions:[{id:makeId(),kind:'author',author:person.name,description,createdAt:at}],
          history:[{status:'submitted',at,actor:person.name,note:'Практика Global предложена для самостоятельного рассмотрения в этом кампусе.'}]})

      } else {
        if (command.type === 'create') {
          if (person.role !== 'student') throw new Error('Создать инициативу может студент.')
          if (![command.initiative.title, command.initiative.category, command.initiative.description].every(value => value?.trim())) throw new Error('Заполните название, категорию и описание.')
          const idea = command.initiative
          if (idea.estimate && !isBudget(idea.estimate)) throw new Error('Проверьте бюджет. Можно оставить поле пустым или указать сумму в тенге.')
          const existing = next.find(row => row.id === idea.id)
          if (existing) {
            if (sameCampus(existing, person) && existing.authorId === person.id) return visible(next, person)
            throw new Error('Этот номер записи уже используется.')
          }
          const number = nextNumber(next,person)
          next = [{ ...command.initiative, number, campus:person.campus, threshold:state.thresholds[person.campus], queued:false, published:true, publishedAt:new Date().toISOString(), status:'review', history:[{status:'review',at:new Date().toISOString(),actor:person.name,actorId:person.id,note:'Идея опубликована в кампусе.'}], supporters:[], author:person.name, authorId: person.id }, ...next]
        } else {
          const index = next.findIndex(item => item.id === command.id && canRead(item, person))
          if (index < 0) throw new Error('Инициатива недоступна.')
          if(command.action.type==='link'){
            const otherId=command.action.other
            const other=next.find(row=>row.id===otherId)
            const current=next[index]
            if(person.role!=='admin'||!other||other===current||!sameCampus(other,person)||!other.published||!current.published)throw Error('Выберите опубликованную идею этого кампуса.')
            for(const [row,peer] of [[current,other],[other,current]]){
              if(!row.relatedIds?.includes(peer.id)){
                row.relatedIds=[...(row.relatedIds??[]),peer.id]
                row.history.push({status:row.status,at:new Date().toISOString(),actor:person.name,note:'KP-'+peer.number,stage:'Связанная идея'})
              }
            }
          } else next[index] = transition(next[index], person, command.action)
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify({...state,rows:next}))
      return visible(next,person)
    }
    return withStorage(save)
  },
}

export function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `initiative-${Date.now()}-${Math.random().toString(16).slice(2)}`
}
