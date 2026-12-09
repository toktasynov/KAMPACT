import { isBudget } from './format.ts'
import type { Campus, EditableIdea, ContributionKind, Initiative, Pilot, PilotDecision, Role, Status } from './types'

export const people = [
  { id: 'demo-current-student', name: 'Алия С.', role: 'student', campus: 'north' },
  { id: 'demo-student-b', name: 'Данияр К.', role: 'student', campus: 'north' },
  { id: 'demo-admin', name: 'Ответственный университета', role: 'admin', campus: 'north' },
  { id: 'demo-company', name: 'Представитель бизнеса', role: 'business', campus: 'north' },
  { id: 'south-admin', name: 'Координатор Юга', role: 'admin', campus: 'south' },
  { id: 'south-student', name: 'Студент Юга', role: 'student', campus: 'south' },
] as const satisfies readonly { id: string; name: string; role: Role; campus: Campus; admission?: 'open'; university?: string }[]
export type Person = { id: string; name: string; role: Role; campus: Campus; admission?: 'open'; university?: string }

export const statusLabels: Record<Status, string> = {
  submitted: 'Идея на модерации', review: 'Открыта для участия', pilot: 'Пилот',
  decision: 'Ожидает решения', scaled: 'Масштабирование', implemented: 'Реализована', declined: 'Закрыта',
}

export const campusNames: Record<string,string> = { north: 'Север', south: 'Юг' }
export const demoThreshold = 1
export const thresholdOf = (item: Initiative) => item.thresholdOverride ?? item.threshold ?? demoThreshold
export const inReview = (item: Initiative) => !!item.queued
export const sameCampus = (item: Initiative, person: Person) => (item.campus ?? 'north') === person.campus
export function phase(item: Initiative) {
  if(item.reviewHold && item.status==='review')return 'Приостановлено'
  if(item.publicCopy && item.status==='review')return item.queued?'Рассмотрение университетом':'Сбор голосов'
  if (item.status === 'review') return inReview(item) ? 'Рассмотрение университетом' : 'Сбор голосов'
  return statusLabels[item.status]
}

export function canRead(item: Initiative, person: Person) {
  if (!sameCampus(item, person)) return false
  if (person.role === 'business') return !!(item.published && item.partnerNeed)
  return person.role === 'admin' || item.authorId === person.id || item.published === true
}

export function canParticipate(item: Initiative, person: Person) {
  return sameCampus(item, person) && person.role === 'student' && item.published === true && item.status === 'review'
}

export type Action =
  | { type:'interest' | 'enrol'; active:boolean }
  | { type:'direct'; note:string; owner:string; resources:string; cost:string }
  | { type:'pause' | 'resume' | 'clarify'; note:string }
  | { type:'link'; other:string }
  | { type: 'edit'; fields: EditableIdea }
  | { type: 'expedite'; note: string }
  | { type: 'target'; value: number; note: string }
  | { type: 'assign'; owner: string; due: string }
  | { type: 'seek'; need: string }
  | { type: 'offer'; id: string; kind: string; description: string }
  | { type: 'answer'; id: string; accept: boolean }
  | { type: 'evaluate'; response: string }
  | { type: 'reply'; note:string }
  | { type: 'support' | 'join'; active?: boolean }
  | { type: 'scale'; note: string }
  | { type: 'suggest'; kind?: ContributionKind; description: string; id: string }
  | { type: 'publish' | 'decline'; note: string }
  | { type: 'draft' | 'approve'; pilot: Pilot }
  | { type: 'measure'; observation: string; result: number; attendance?:number; repeats?:number; satisfaction?:number; spent?:number }
  | { type: 'decide'; decision: PilotDecision; note: string }

export function transition(item: Initiative, person: Person, action: Action): Initiative {
  if (!canRead(item, person)) throw new Error('Нет доступа к этой идее.')
  const at = new Date().toISOString()
  function advance(status: Status, note: string, changes: Partial<Initiative> = {}, stage?: string) {
    return { ...item, ...changes, status, history: [...item.history, { status, at, note, stage, actorId: person.id, actor: person.name }] }
  }
  const assignment = {reviewOwner:item.reviewOwner || 'Координатор кампуса', reviewDue:item.reviewDue || new Date(Date.now()+7*86400000).toISOString().slice(0,10)}
  if (action.type === 'edit' && person.role === 'student' && person.id === item.authorId && ['submitted','review'].includes(item.status)) {
    const f = action.fields
    if (f.estimate && !isBudget(f.estimate) && f.estimate !== item.estimate) throw new Error('Укажите неотрицательную сумму в тенге, до двух знаков после запятой.')
    const locked = item.status === 'review' && inReview(item)
    if (!f.title.trim() || !f.category.trim() || !f.description?.trim()) throw new Error('Заполните основные поля идеи.')
    const changed = f.title !== item.title || f.description !== (item.description || item.suggestedSolution || item.problem) || (f.benefit || '') !== (item.benefit || '') || f.category !== item.category
    if (changed && locked) throw new Error('Концепция зафиксирована для рассмотрения университетом. Можно уточнить ресурсы и стоимость.')
    const withdrawn = changed && item.published
    const solutions = item.solutions.map(s => s.kind === 'author' ? { ...s, description: f.description! } : s)
    return advance(item.status, withdrawn ? 'Концепция обновлена. Голосование началось заново.' : 'Автор обновил предложение.',
      { ...f, solutions, ...(withdrawn ? { published:true, queued:false, supporters:[], interested:[], partnerNeed:undefined, offers:[], pilot:undefined, reviewDue:undefined, reviewOwner:undefined } : {}) }, 'Доработка')
  }
  if (action.type === 'evaluate' && person.role === 'student' && ['decision','implemented','scaled'].includes(item.status) && action.response.trim()) {
    return advance(item.status, action.response.trim(), { evaluations:{ ...item.evaluations, [person.id]:action.response.trim() } }, 'Отзыв о результате')
  }
  if (action.type === 'offer' && person.role === 'business' && item.partnerNeed && action.description.trim() && action.kind.trim() && ['pilot','review'].includes(item.status)) {
    if (item.offers?.some(o => o.id === action.id)) return item
    return advance(item.status, 'Получено предложение ресурсов.', { offers:[...(item.offers ?? []), { id:action.id, businessId:person.id, kind:action.kind, description:action.description, state:'Предложено' }] }, 'Партнёрство')
  }
  if (action.type === 'join' && person.role === 'student' && item.published && ['review','pilot','implemented','scaled'].includes(item.status)) {
    const members = item.members ?? []
    const leaving = members.includes(person.id)
    if (action.active === leaving) return item
    return advance(item.status, leaving ? 'Вышел из команды.' : 'Присоединился к реализации.',
      { members: leaving ? members.filter(id => id !== person.id) : [...members, person.id] }, 'Команда')
  }
  if ((action.type==='interest' || action.type==='enrol') && item.published && person.role==='student' && person.id!=='guest') {
    const signing=action.type==='enrol'
    if(signing ? item.status!=='pilot' : item.status!=='review')throw Error('Действие недоступно на этом этапе.')
    const field=signing?'registrations':'interested'
    const list=item[field] ?? []
    if(list.includes(person.id)===action.active)return item
    if(signing && action.active && item.pilot?.capacity && list.length>=item.pilot.capacity)throw Error('Все места заняты.')
    const note=signing ? (action.active?'Запись на испытание':'Запись отменена') : (action.active?'Планирует пользоваться':'Интерес отозван')
    return advance(item.status,note,{[field]:action.active?[...list,person.id]:list.filter(id=>id!==person.id)},signing?'Участие в испытании':'Интерес')
  }
  if (canParticipate(item, person)) {
    if (action.type === 'support' && (item.authorId !== person.id || item.supporters.includes(person.id))) {
      if (action.active === item.supporters.includes(person.id)) return item
      const supporters = item.supporters.includes(person.id)
        ? item.supporters.filter(id => id !== person.id) : [...item.supporters, person.id]
      return advance(item.status, supporters.includes(person.id) ? 'Поддержал идею.' : 'Отозвал поддержку.', { supporters }, 'Поддержка сообщества')
    }
    if (action.type === 'suggest' && action.description.trim()) {
      if (item.solutions.some(s => s.id === action.id)) return item
      const solution = { id: action.id, kind: action.kind ?? 'alternative', authorId: person.id, author: person.name, description: action.description.trim(), createdAt: at }
      return advance(item.status, solution.description, { solutions: [...item.solutions, solution] }, 'Совместное развитие')
    }
  }
  if (person.role === 'admin') {
    if(item.status==='review' && 'note' in action && action.note.trim()){
      if(action.type==='pause')return advance('review',action.note,{reviewHold:action.note},'Приостановлено')
      if(action.type==='resume')return advance('review',action.note,{reviewHold:undefined},'Рассмотрение возобновлено')
      if(action.type==='clarify')return advance('review',action.note,{},'Ответ университета')
      if(action.type==='direct' && !item.reviewHold && action.owner.trim() && action.resources.trim() && isBudget(action.cost))return advance('implemented',action.note,{decisionNote:action.note,pilot:undefined,implementation:{owner:action.owner.trim(),resources:action.resources.trim(),cost:action.cost}},'Прямое внедрение')
    }
    if (action.type === 'reply' && action.note.trim())
      return advance(item.status, action.note, {}, 'Ответ университета')
    if (action.type === 'expedite' && item.status === 'review' && !inReview(item) && action.note.trim())
      return advance('review', action.note, { queued:true, ...assignment }, 'Досрочное рассмотрение')
    if (action.type === 'assign' && item.status === 'review' && action.owner.trim() && action.due)
      return advance('review', `${action.owner} · срок ответа ${action.due}`, { queued:true, reviewOwner:action.owner, reviewDue:action.due }, 'Назначен ответственный')
    if (action.type === 'seek' && item.published && (item.status === 'pilot' || (item.status === 'review')) && action.need.trim())
      return advance(item.status, action.need, { partnerNeed:action.need }, 'Запрос партнёрам')
    if (action.type === 'answer' && item.offers?.some(o=>o.id === action.id && o.state === 'Предложено'))
      return advance(item.status, action.accept ? 'Участие партнёра согласовано.' : 'Предложение партнёра отклонено.',
        { offers:item.offers.map(o=>o.id === action.id ? {...o,state:action.accept ? 'Согласовано' : 'Отклонено'} : o) }, 'Партнёрство')
    if (item.status === 'implemented' && action.type === 'scale' && action.note.trim())
      return advance('scaled', action.note)
    if (item.status === 'submitted' && action.type === 'publish' && action.note.trim())
      return advance('review', action.note, { published: true, publishedAt: at })
    if (['submitted', 'review'].includes(item.status) && action.type === 'decline' && action.note.trim())
      return advance('declined', action.note, {published:false})
    if ((action.type === 'draft' || action.type === 'approve') && action.pilot.budget && !isBudget(action.pilot.budget) && action.pilot.budget !== item.pilot?.budget)
      throw new Error('Проверьте бюджет пилота. Укажите сумму в тенге, например 15 000 ₸.')
    if (item.status === 'review' && action.type === 'draft' && action.pilot.owner.trim())
      return advance('review', 'Оценены ресурсы и подготовлен план пилота.', { queued:true, pilot: action.pilot }, 'Оценка')
    if (item.status === 'review' && action.type === 'approve') {
      const p = action.pilot
      if(item.reviewHold || (p.startDate && p.startDate>p.dueDate) || (p.capacity!=null && (!Number.isSafeInteger(p.capacity)||p.capacity<1)))throw Error('Проверьте период, места и состояние рассмотрения.')
      if (p.metric.trim() && p.owner.trim() && p.dueDate && p.resources?.trim() && p.budget.trim() && p.unit?.trim() &&
          Number.isFinite(p.baseline) && Number.isFinite(p.target) &&
          item.solutions.some(solution => solution.id === p.solutionId)) {
        const agreed = advance('review', 'Ответственный согласовал выбранный вариант и ресурсы.', {}, 'Согласование')
        const started = advance('pilot', `Согласован пилот. ${p.resources}. Бюджет: ${p.budget}. Цель: ${p.baseline} → ${p.target} ${p.unit}.`, { pilot: p, registrations:[], decisionNote: undefined })
        return { ...started, history: [...agreed.history, started.history[started.history.length - 1]] }
      }
    }
    if (item.status === 'pilot' && item.pilot && action.type === 'measure' && action.observation.trim() && Number.isFinite(action.result) && [action.attendance,action.repeats].every(v=>v==null || (Number.isSafeInteger(v) && v>=0)) && (action.satisfaction==null || (action.satisfaction>=0 && action.satisfaction<=100)) && (action.spent==null || (Number.isFinite(action.spent) && action.spent>=0)))
      return advance('decision', `Измерение: ${action.result} ${item.pilot.unit ?? ''}. ${action.observation}`, { pilot: { ...item.pilot, result: action.result, observation: action.observation, attendance:action.attendance, repeats:action.repeats, satisfaction:action.satisfaction, spent:action.spent } })
    if (item.status === 'decision' && item.pilot && action.type === 'decide' && action.note.trim()) {
      const next = { implement: 'implemented', refine: 'review', close: 'declined' } as const
      return advance(next[action.decision], action.note, { decisionNote: action.note, pilot: { ...item.pilot, decision: action.decision } })
    }
  }
  throw new Error('Действие недоступно. Проверьте этап и заполнение полей.')
}
