import {t,language} from '../language'
import {dateLabel} from '../format'
import type {Initiative} from '../types'
import {compare,demand,type Measurement} from '../features/initiatives/impactData'

export function ImpactCompare({pilot,decision}:{pilot:Measurement;decision?:string}) {
  const {delta,percent}=compare(pilot)
  const number=(n:number,signed=false)=>new Intl.NumberFormat(language(),{maximumFractionDigits:2,signDisplay:signed?'exceptZero':'auto'}).format(n)
  const reading=(n?:number)=>typeof n==='number' && Number.isFinite(n)?number(n)+' '+(pilot.unit || ''):'—'
  return <section className="impact-evidence compare-sheet" aria-label="Impact Compare">
    <header><small>Impact Compare</small><h3>{pilot.metric || t('Измерение пилота')}</h3></header>
    <dl className="compare-values">{[[t('До испытания'),reading(pilot.baseline)],[t('После испытания'),reading(pilot.result)],[t('Изменение'),delta==null?'—':number(delta,true)+' '+(pilot.unit || '')]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {delta==null ? <p>{t('Для сравнения нужны исходное и итоговое измерения.')}</p> : <p>{percent==null?t('Для этой базы процент не рассчитывается.'):t('От исходного значения')+' · '+number(percent,true)+'%'}</p>}
    {(pilot.startDate || pilot.dueDate) && <p className="measure-period">{t('Период пилота')} · {[pilot.startDate,pilot.dueDate].filter(Boolean).map(d=>dateLabel(d)).join(' — ')}</p>}
    {pilot.observation && <p className="field-note">{pilot.observation}</p>}
    {(decision || pilot.decision) && <p><strong>{t('Решение университета')}</strong> · {decision || t(({implement:'Принято к внедрению',refine:'Повторное испытание',close:'Закрыта'} as const)[pilot.decision!])}</p>}
  </section>
}

export function DemandAnalysis({item,local}:{item:Initiative;local:boolean}) {
  const rows=demand(item,local)
  const max=Math.max(1,...rows.map(([,n])=>n ?? 0))
  const feedback=item.evaluations?Object.keys(item.evaluations).length:undefined
  return <section className="impact-evidence demand-sheet" aria-label="Demand Analysis"><header><small>Demand Analysis</small><h3>{t('Востребованность')}</h3></header>
    <p>{t('Голоса, намерения, запись и посещение учитываются отдельно.')}</p>
    <dl className="signal-readings">{rows.map(([label,n])=><div key={label}><dt>{t(label)}</dt><dd><span className="signal-track" aria-hidden="true">{n!=null && <i style={{width:(100*n/max)+'%'}}/>}</span><b>{n ?? '—'}</b></dd></div>)}</dl>
    <dl className="signal-foot"><div><dt>{t('Отзывы студентов')}</dt><dd>{feedback ?? '—'}</dd></div><div><dt>{item.pilot?.metric || t('Результат пилота')}</dt><dd>{item.pilot?.result!=null?[item.pilot.result,item.pilot.unit].join(' '):'—'}</dd></div></dl>
    {item.registrations && item.pilot?.attendance!=null && item.registrations.length!==item.pilot.attendance &&
      <p>{t('Запись показывает намерение прийти. Университет указывает общую посещаемость. По этим данным нельзя определить, кто из записавшихся пришёл.')}</p>}
    <small>{t('Прочерк означает, что данных нет.')}</small>
  </section>
}
