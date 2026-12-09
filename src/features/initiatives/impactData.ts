import type {Initiative, Pilot} from '../../types'
export type Measurement = Pick<Pilot,'metric'|'unit'|'baseline'|'result'|'startDate'|'dueDate'|'observation'|'decision'|'target'>
export function compare(p?: Measurement) {
  const before=p?.baseline, after=p?.result
  if(typeof before!=='number' || !Number.isFinite(before) || typeof after!=='number' || !Number.isFinite(after))return {}
  const delta=after-before
  return {delta, percent:before>0 && Number.isFinite(100*delta/before) ? 100*delta/before : undefined}
}
export function demand(i:Initiative,local:boolean) {
  const distinct=(ids?:string[])=>ids ? new Set(ids).size : undefined
  return [
    ['Поддержали идею',i.publicVotes ?? distinct(i.supporters)],
    ['Планируют пользоваться',local ? distinct(i.interested) : undefined],
    ['Записались на испытание',local ? distinct(i.registrations) : undefined],
    ['Фактические участники',i.pilot?.attendance],
  ] as const
}
export const hasDecisionRecord=(i:Initiative)=>['implemented','scaled','decision','declined'].includes(i.status) || !!i.reviewHold || i.pilot?.decision==='refine' || i.history.some((event,n)=>event.stage==='Приостановлено' || (event.status==='review' && i.history[n-1]?.status==='decision'))
export function decisionReason(i:Initiative) {
  if(i.status==='declined')return i.history.find(e=>e.status==='declined')?.note || i.decisionNote
  return i.reviewHold || i.decisionNote || i.history.filter((event,n)=>event.status==='declined' || event.stage==='Приостановлено' || event.stage==='Рассмотрение возобновлено' || (event.status==='review' && i.history[n-1]?.status==='decision')).pop()?.note
}
