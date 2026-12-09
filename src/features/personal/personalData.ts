import type { Initiative, Material } from '../../types'
import { phase, canRead, type Person } from '../../initiativeWorkflow.ts'

export type Draft = { id: string; fields: Record<string, string>; at: string; materials?: Material[] }
export type PersonalData = {
  saved: string[]
  read: string[]
  drafts: Draft[]
  showCount: boolean
  theme: 'system' | 'light' | 'dark'
}
export type PersonalEdit = (data: PersonalData) => PersonalData
export const emptyPersonal = (): PersonalData => ({
  saved: [],
  read: [],
  drafts: [],
  showCount: true,
  theme: 'system',
})
export function personalKey(person: Person) {
  return 'kampact.personal.v1.' + person.campus + '.' + person.id
}
export function readPersonal(person: Person, storage: Storage = localStorage): PersonalData {
  const raw = storage.getItem(personalKey(person))
  if (raw === null) return emptyPersonal()
  const data = JSON.parse(raw)
  const strings = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string')
  if (
    !data ||
    !strings(data.saved) ||
    !strings(data.read) ||
    !Array.isArray(data.drafts) ||
    !data.drafts.every(
      (d: Draft) =>
        d &&
        typeof d.id === 'string' &&
        typeof d.at === 'string' &&
        d.fields &&
        typeof d.fields === 'object' &&
        Object.values(d.fields).every((v) => typeof v === 'string') &&
        (!d.materials ||
          (Array.isArray(d.materials) &&
            d.materials.every(
              (m) =>
                m && typeof m.name === 'string' && typeof m.url === 'string' && typeof m.image === 'boolean',
            ))),
    ) ||
    !['system', 'light', 'dark'].includes(data.theme) ||
    typeof data.showCount !== 'boolean'
  )
    throw new Error('Не удалось прочитать личные данные этого профиля.')
  return data
}
export async function changePersonal(person: Person, edit: PersonalEdit, storage: Storage = localStorage) {
  const key = personalKey(person)
  const apply = () => {
    const data = edit(readPersonal(person,storage))
    storage.setItem(key, JSON.stringify(data))
    return data
  }
  return navigator.locks ? navigator.locks.request(key, apply) : apply()
}
export function setMembership(list: string[], id: string, active: boolean) {
  return active ? [...new Set([...list, id])] : list.filter((x) => x !== id)
}
export function notifications(items: Initiative[], person: Person) {
  return items
    .filter(
      (i) =>
        canRead(i, person) &&
        (i.authorId === person.id || i.registrations?.includes(person.id) || i.interested?.includes(person.id) || i.members?.includes(person.id) || i.supporters.includes(person.id)),
    )
    .flatMap((i) =>
      i.history.map((event, index) => ({
        id: JSON.stringify([i.id, i.createdAt, index, event.at, event.status]),
        idea: i,
        event,
        index,
      })),
    )
    .filter((n) => n.event.actorId ? n.event.actorId !== person.id : n.event.actor !== person.name)
    .sort((a, b) => b.event.at.localeCompare(a.event.at) || b.index - a.index)
}
export function publicationDate(i: Initiative) {
  if (!i.published) return ''
  return (
    i.publishedAt ||
    i.history.find(
      (e, index) => e.status === 'review' && (!index || i.history[index - 1].status === 'submitted'),
    )?.at ||
    ''
  )
}
export const stages = [
  'Идея на модерации',
  'Сбор голосов',
  'Рассмотрение университетом',
  'Пилот',
  'Приостановлено',
  'Ожидает решения',
  'Реализована',
  'Масштабирование',
  'Закрыта',
]
export type Filters = { search: string; category: string; stage: string; since: string; order: string }
export function searchIdeas(rows: Initiative[], f: Filters, additionalText?: (item: Initiative) => string) {
  const query = f.search.toLocaleLowerCase('ru').trim()
  return rows
    .filter(
      (i) =>
        (!f.category || i.category === f.category) &&
        (!f.stage || phase(i) === f.stage) &&
        (!f.since || Date.parse(publicationDate(i)) >= new Date(f.since + 'T00:00:00').getTime()) &&
        (!query ||
          [
            i.title,
            i.category,
            i.description,
            i.suggestedSolution,
            i.benefit,
            i.problem,
            i.location,
            'KP-' + i.number,
              additionalText?.(i),
          ]
            .join(' ')
            .toLocaleLowerCase('ru')
            .includes(query)),
    )
    .sort(
      (a, b) =>
        (f.order === 'popular'
          ? (b.publicVotes ?? b.supporters.length) - (a.publicVotes ?? a.supporters.length)
          : f.order === 'stage'
            ? stages.indexOf(phase(a)) - stages.indexOf(phase(b))
            : 0) || (publicationDate(b) || b.createdAt).localeCompare(publicationDate(a) || a.createdAt),
    )
}
