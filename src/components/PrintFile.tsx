import {useEffect,useState} from 'react'
import {createPortal,flushSync} from 'react-dom'
import {Printer} from 'lucide-react'
import {t,historyText} from '../language'
import {phase,statusLabels} from '../initiativeWorkflow'
import {dateLabel,formatBudget} from '../format'
import type {Initiative} from '../types'
import {ImpactCompare} from './ImpactEvidence'
import {Wordmark} from './Wordmark'
import {ImpactStamp} from './ImpactStamp'
import {decisionReason} from '../features/initiatives/impactData'

export function PrintFile({item,publicOnly,demo}:{item:Initiative;publicOnly:boolean;demo:boolean}) {
  const [issued,setIssued]=useState('')
  useEffect(()=>{
    const before=()=>flushSync(()=>setIssued(new Date().toISOString()))
    const after=()=>setIssued('')
    window.addEventListener('beforeprint',before);window.addEventListener('afterprint',after)
    return ()=>{window.removeEventListener('beforeprint',before);window.removeEventListener('afterprint',after)}
  },[])
  const pilot=publicOnly?undefined:item.pilot
  const fields=[
    ['Категория',t(item.category)],['Текущий этап',t(phase(item))],['Автор',!publicOnly && item.author],
    ['Описание',item.description || item.suggestedSolution],['Польза для студентов',item.benefit],
    ['Ресурсы',!publicOnly && (item.implementation?.resources || pilot?.resources || item.resources)],
    ['Оценка автора',!publicOnly && item.estimate && formatBudget(item.estimate)],
    ['Плановый бюджет',pilot?.budget && formatBudget(pilot.budget)],
    ['Фактические расходы, ₸',pilot?.spent!=null ? formatBudget(String(pilot.spent)) : !publicOnly && item.implementation?.cost && formatBudget(item.implementation.cost)],
    ['Место испытания',pilot?.place],['Ответственный',pilot?.owner],['Цель',pilot?.target!=null && [pilot.target,pilot.unit].join(' ')],
  ] as const
  const events=publicOnly?[]:item.history.filter((e,i,a)=>e.status!==a[i-1]?.status || ['Согласование','Приостановлено','Рассмотрение возобновлено','Прямое внедрение'].includes(e.stage || ''))
  return <><button className="secondary-button" onClick={()=>{flushSync(()=>setIssued(new Date().toISOString()));window.print()}}><Printer size={15}/>{t('Печать / PDF')}</button>
    {issued && createPortal(<article className="print-file"><header><Wordmark/><span>Project File · KP-{item.number}</span></header>
      <small>{demo && t('Демонстрационные данные')+' · '}{t('Дата формирования')} · {dateLabel(issued)}</small><h1>{item.title}</h1>
      <dl>{fields.map(([label,value])=>value?<div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>:null)}</dl>
      {pilot && <ImpactCompare pilot={pilot} decision={item.decisionNote}/>}
      {!pilot && (!publicOnly || item.publicCopy) && decisionReason(item) && <p><b>{t('Решение университета')}</b> · {decisionReason(item)}</p>}
      {events.length>0 && <section className={events.length<=8?"short-decision-log":undefined}><h2>Impact Line</h2>{events.map((e,i)=><p key={i}><b>{dateLabel(e.at)} · {t(e.stage || statusLabels[e.status])}</b><br/>{historyText(e)}</p>)}</section>}
      {!publicOnly && <ImpactStamp item={item}/>}
    </article>,document.body)}</>
}
