import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import type { Initiative } from '../types'
import { campusNames } from '../initiativeWorkflow'
import { dateLabel } from '../format'
import { t } from '../language'

export function ImpactStamp({item}:{item:Initiative}) {
  const adopted=(item.status==='implemented' || item.status==='scaled') &&
    !item.publicCopy && (!item.pilot?.decision || item.pilot.decision==='implement')
  const decision=item.history.find((entry,index)=>entry.status==='implemented' &&
    (!entry.stage || entry.stage==='Прямое внедрение') && item.history[index-1]?.status!=='implemented')
  const issued=adopted && !!(decision || item.implementation || item.pilot?.decision==='implement')
  const previous=useRef(issued)
  const [fresh,setFresh]=useState(false)
  useEffect(()=>{
    if(issued && !previous.current && !matchMedia('(prefers-reduced-motion: reduce)').matches)setFresh(true)
    previous.current=issued
  },[issued])
  if(!issued)return null
  const campus=item.campus && (campusNames[item.campus] || item.campus)
  return <section className={'impact-stamp'+(fresh?' newly-issued':'')} aria-label="Impact Stamp" onAnimationEnd={()=>setFresh(false)}>
    <div className="stamp-imprint"><span>KAMPACT</span><Check size={27} aria-hidden="true"/><code>KP-{item.number}</code></div>
    <div className="stamp-record"><small>Impact Stamp</small><h2>{t('Принято к внедрению')}</h2>
      <div className="stamp-meta">{campus && <span>{t(campus)}</span>}{decision?.at && <time dateTime={decision.at}>{dateLabel(decision.at)}</time>}
      {item.implementation ? <span>{t('Прямое внедрение')}</span> : item.pilot?.decision==='implement' && <span>{t('По итогам пилота')}</span>}</div>
      {item.decisionNote && <p>{item.decisionNote}</p>}
      {item.status==='scaled' && <a className="stamp-global" href="#demo/view/global">{t('Практика в Global')} ↗</a>}
    </div>
    {item.pilot?.result!=null && <div className="stamp-reading"><small>{t('Результат пилота')}</small><strong>{item.pilot.result} <span>{item.pilot.unit}</span></strong><span>{item.pilot.metric}</span></div>}
  </section>
}
