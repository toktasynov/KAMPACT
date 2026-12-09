import { useId, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, FlaskConical, Layers, MapPin, Plus } from 'lucide-react'
import { CampusPulse } from '../components/CampusPulse'
import { phase } from '../initiativeWorkflow'
import { dateLabel } from '../format'
import type { Initiative } from '../types'
import { t } from '../language'

export const sampleCampuses:Record<string,string>={'demo-defense':'Narxoz · учебный кампус',south:'Юг · учебный кампус'}
type Props={
  editBrief?:boolean; local?:boolean; publicEvents:boolean; scope:string; choices:Record<string,string>
  items:Initiative[]; choose:(id:string)=>void; open:(id:string)=>void; canOpen:(idea:Initiative)=>boolean; create?:()=>void
}

function AtlasMark() {
  return <svg className="atlas-mark" viewBox="0 0 72 66" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
      <path fill="var(--paper)" d="m6 39 31-17 29 15-31 18z"/><path d="m6 39 1 5 28 16 31-18v-5M35 55v5"/>
      <path fill="var(--surface)" d="m6 28 31-17 29 15-31 18z"/><path d="m6 28 1 5 28 16 31-18v-5M35 44v5"/>
      <path fill="var(--paper)" d="M6 17 37 1l29 14-31 18z"/>
      <path d="m15 17 12-6 11 5-12 6zm26-7 12 6-11 6-12-6z" stroke="var(--secondary)"/>
    </g><path d="m24 25 11-6 13 6" stroke="var(--accent-ink)" strokeWidth="2.5"/><circle cx="48" cy="25" r="3" fill="var(--accent-ink)"/>
  </svg>
}

function RecordLink({item,open,canOpen}:{item:Initiative}&Pick<Props,'open'|'canOpen'>) {
  return canOpen(item) ? <button type="button" className="atlas-record-link" onClick={()=>open(item.id)}>{item.title}<ArrowUpRight size={15}/></button> : <strong>{item.title}</strong>
}

function Atlas({items,open,canOpen}:Pick<Props,'items'|'open'|'canOpen'>) {
  const [axis,setAxis]=useState<'category'|'location'>('category')
  const [choice,setChoice]=useState('')
  const panel=useId()
  const grouped=new Map<string,Initiative[]>()
  for(const item of items){
    const key=item[axis]?.trim() || (axis==='location'?'Без привязки к месту':'Другое')
    if(!grouped.has(key))grouped.set(key,[])
    grouped.get(key)!.push(item)
  }
  const groupName=(value:string)=>axis==='category' || value==='Без привязки к месту' ? t(value) : value
  const groups=[...grouped].sort(([a,aa],[b,bb])=>bb.length-aa.length || groupName(a).localeCompare(groupName(b),document.documentElement.lang))
  const active=grouped.has(choice)?choice:groups[0]?.[0]
  const records=grouped.get(active) || []
  return <section className="campus-atlas"><header className="atlas-section-head"><h2>{t('Атлас инициатив')}</h2>
    <div className="atlas-axis" aria-label={t('Группировка инициатив')}>{(['category','location'] as const).map(value=>
      <button type="button" key={value} aria-pressed={axis===value} onClick={()=>{setAxis(value);setChoice('')}}>
        {value==='category'?<Layers size={14}/>:<MapPin size={14}/>} {t(value==='category'?'Направления':'Пространства')}</button>)}</div></header>
    {groups.length>0 ? <div className="atlas-spread">
      <div className="atlas-plate"><div className="atlas-caption"><span>{t('Опубликованные инициативы')}</span><b>{items.length}</b></div>
        <div className="atlas-branches">{groups.map(([label,rows],index)=>{
          const last=index===groups.length-1
          return <button className="atlas-branch" key={label} aria-pressed={active===label} aria-controls={panel} onClick={()=>setChoice(label)}>
            <svg viewBox="0 0 70 42" preserveAspectRatio="none" aria-hidden="true" fill="none"><path d={last?'M9 0v12q0 9 10 9':'M9 0v42M9 12q0 9 10 9'}/>
              <path d="M19 21h38"/><circle cx="57" cy="21" r="3.5"/></svg>
            <span>{groupName(label)}</span><b>{rows.length}</b></button>
        })}</div></div>
      <div className="atlas-register" id={panel}><header><span>{t(axis==='category'?'Направление':'Пространство')}</span><h3>{groupName(active)}</h3></header>
        <ul key={axis+active}>{records.map(item=><li key={item.id}><code>KP-{item.number}</code><div><RecordLink item={item} open={open} canOpen={canOpen}/>
          <small>{t(phase(item))}{(axis==='category'?item.location:item.category) && <> · {axis==='category'?item.location:t(item.category)}</>}</small></div></li>)}</ul>
      </div>
    </div> : <p className="atlas-empty">{t('Атлас появится с первой опубликованной инициативой.')}</p>}
  </section>
}

export function Campus({scope,choices,items,choose,open,canOpen,create,editBrief,local,publicEvents}:Props){
  const key='kampact.campus.brief.'+scope
  const [brief,setBrief]=useState(()=>{try{return local?localStorage.getItem(key)||'':''}catch{return ''}})
  const [issue,setIssue]=useState(false)
  const projects=items.filter(i=>i.published && !i.sampleCampus)
  const samples=items.filter(i=>i.sampleCampus)
  const pilots=projects.filter(i=>i.status==='pilot' || i.status==='decision')
  const results=projects.filter(i=>i.status==='implemented' || i.status==='scaled')
  return <section className="campus-book">
    <header className="atlas-mast"><AtlasMark/><div className="atlas-name"><small>{t(local?'Демо-кампус':'Кампус')}</small><h1>{t(choices[scope] || scope)}</h1></div>
      <div className="atlas-controls"><label>{t('Выбор кампуса')}<select value={scope} onChange={e=>choose(e.target.value)}>{Object.entries(choices).map(([id,n])=><option key={id} value={id}>{t(n)}</option>)}</select></label>
      {create && <button className="action-dark" onClick={create}><Plus size={16}/>{t('Предложить идею')}</button>}</div>
    </header>
    {(editBrief || brief) && <details className="atlas-brief"><summary>{t('Приоритеты и ресурсы кампуса')}<ChevronRight size={15}/></summary>
      {editBrief?<form className="workspace-form" onSubmit={e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('brief')).trim();try{localStorage.setItem(key,value);setBrief(value);setIssue(false)}catch{setIssue(true)}}}><label>{t('Направления, возможности и ограничения')}<textarea name="brief" defaultValue={brief} maxLength={1200}/></label><button className="secondary-button">{t('Сохранить изменения')}</button>{issue && <p role="alert">{t('Не удалось сохранить изменения')}</p>}</form>:<p>{brief}</p>}</details>}
    <Atlas items={projects} open={open} canOpen={canOpen}/>
    <div className="atlas-editions">{[{title:'Пилоты кампуса',rows:pilots,Icon:FlaskConical},{title:'Реализованные улучшения',rows:results,Icon:Check}].map(({title,rows,Icon},index)=>
      <section className="atlas-edition" key={title}><header><Icon size={17}/><h2>{t(title)}</h2><code>{rows.length}</code></header>
        {rows.length===0 ? <p>{t('Пока нет опубликованных проектов на этом этапе.')}</p> : <ul>{rows.map(item=><li key={item.id}>
          <div className="atlas-folio"><code>KP-{item.number}</code><span>{t(item.status==='pilot' && item.history.some(e=>e.stage==='Начало испытания') ? 'Идёт испытание' : phase(item))}</span></div><RecordLink item={item} open={open} canOpen={canOpen}/>
          {index===0 && item.pilot && <p>{item.pilot.startDate && <>{dateLabel(item.pilot.startDate,true)} – </>}{dateLabel(item.pilot.dueDate,true)}{item.pilot.place && ' · '+item.pilot.place}</p>}
          {index===0 && local && item.status==='pilot' && item.pilot?.capacity && !item.publicCopy && <small>{t('Свободные места')} · {Math.max(0,item.pilot.capacity-(item.registrations?.length || 0))}</small>}
          {index===0 && item.status==='decision' && item.pilot?.result!=null && <small>{t('Результат пилота')} · {item.pilot.result} {item.pilot.unit}</small>}
          {index===1 && item.decisionNote && <p>{item.decisionNote}</p>}</li>)}</ul>}
      </section>)}</div>
    <CampusPulse items={projects.filter(canOpen)} guest={publicEvents} open={open}/>
    {samples.length>0 && <section className="atlas-samples"><h2>{t('Примеры инициатив')}</h2>{samples.map(item=><p key={item.id}><RecordLink item={item} open={open} canOpen={canOpen}/></p>)}</section>}
  </section>
}
