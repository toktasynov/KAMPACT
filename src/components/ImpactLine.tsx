import {historyText,t as tr} from '../language'
import type { Initiative } from '../types'
import { phase, statusLabels } from '../initiativeWorkflow'
import { dateLabel } from '../format'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { EventMark } from './EventMark'

export function ImpactLine({ item, compact = false, showNotes = !compact, open }: { item: Initiative; compact?: boolean; showNotes?: boolean; open?:()=>void }) {
  const [expanded,setExpanded]=useState(false)
  const canFold=!compact && item.history.length>5
  const entries = compact ? item.history.slice(-2) : canFold && !expanded ? item.history.slice(-3) : item.history
  return <section className="journey" data-current={item.status} data-compact={compact}>
    <header className="journey-head"><h3>Impact Line</h3>{open
      ? <code className="project-code">KP-{item.number}</code>
      : <div className="current-phase"><span>{tr("Текущий этап")}<span className="phase-separator"> · </span><b>{tr(phase(item))}</b></span></div>}</header>
    {open && <button className="inline-link history-source" onClick={open}>{item.title}<ArrowUpRight size={14}/></button>}
    {canFold && <button className="line-expand" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{tr(expanded?'Свернуть историю':'Показать всю историю')} · {item.history.length}</button>}
    {!entries.length && <p className="line-empty">{tr("Доступных записей в истории пока нет.")}</p>}
    <ol>{entries.map((entry, index) =>
      <li key={entry.at+'-'+(item.history.length-entries.length+index)} data-stage={entry.status} className={index === entries.length - 1 ? 'latest-event' : undefined}>
        <span className="step-index" aria-hidden="true"><EventMark event={entry}/></span><strong>{tr(entry.stage || statusLabels[entry.status])}</strong>
        <time dateTime={entry.at} title={dateLabel(entry.at)}>{index === entries.length - 1 && <span>{tr("Последнее событие · ")}</span>}{dateLabel(entry.at,compact)}</time>
        {showNotes && <p>{entry.actor && <b>{entry.actor} · </b>}{historyText(entry)}</p>}
      </li>
    )}</ol>
  </section>
}
