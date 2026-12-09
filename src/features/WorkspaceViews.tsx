import {t as tr} from '../language'
import {PracticeRoute} from '../components/PracticeRoute'
import {ImpactCompare} from '../components/ImpactEvidence'
import { CampusPulse } from '../components/CampusPulse'
import { dateLabel, formatBudget, voteCount } from '../format'
import { ChevronRight, ArrowUpRight, Plus, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { campusNames, phase, type Person } from '../initiativeWorkflow'
import type { Initiative, View } from '../types'
import { repository, cloud } from '../runtime'
import { makeId, type GlobalCase, type Command } from '../storage'
import { ImpactLine } from '../components/ImpactLine'
import { RoleMark } from '../components/RoleArtwork'
import { FirstSteps } from '../components/FirstSteps'
import { IdeaCard } from './initiatives/IdeaCard'

type Props = {items:Initiative[]; person:Person; open:(id:string)=>void; commit:(c:Command)=>Promise<boolean>}
export function StudentHub({items,person,open,go,vote,guest}:Omit<Props,'commit'> & {go:(v:View)=>void;vote:(id:string)=>void;guest:boolean}) {
  const active=items.filter(i=>i.published && i.status==='review')
    .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,3)
  const supportedCategories=new Set(items.filter(i=>i.supporters.includes(person.id)).map(i=>i.category))
  const recommended=!guest && items.filter(i=>i.published && i.status==='review' && i.authorId!==person.id &&
    !i.supporters.includes(person.id) && supportedCategories.has(i.category)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]
  const featured=recommended || active.find(i=>!guest && i.authorId!==person.id) || active[0]
  const owned=items.filter(i=>i.authorId===person.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))
  const counts=[
    {id:'feed',label:'Идеи',count:items.filter(i=>i.published).length},
    {id:'inProgress',label:'В реализации',count:items.filter(i=>['pilot','decision'].includes(i.status)).length},
    {id:'library',label:'Результаты',count:items.filter(i=>['implemented','scaled'].includes(i.status)).length},
  ] as const
  const roles=[
    ['Студенты','Предлагают идеи и показывают, чем будут пользоваться.'],
    ['Университет','Выделяет ресурсы, проверяет результат и делится опытом в Global.'],
    ['Партнёры','Предлагают услуги и оборудование для конкретных проектов.'],
  ]
  const rollup=<nav className="campus-counts" aria-label={tr("Сейчас в кампусе")}>{counts.map(c=>
    <button key={c.id} onClick={()=>go(c.id)}><b key={c.count}>{c.count}</b><span>{tr(c.label)}</span><ChevronRight size={14}/></button>)}</nav>
  const record=(idea:Initiative,lead=false)=><IdeaCard key={idea.id} idea={idea} featured={lead} variant="note" open={()=>open(idea.id)} person={person} vote={vote}/>
  const history=featured && !featured.publicCopy && <aside className="line-preview">
    <ImpactLine item={featured} compact showNotes open={()=>open(featured.id)}/>
  </aside>
  const updates=<CampusPulse items={items} guest={guest} open={open}/>
  if(guest)return <>
    <div className="guest-opening">
      <header className="guest-lede"><small className="home-context">{tr("Открытый кампус · демо")}</small>
        <h1>{tr("Идеи для кампуса")}</h1>
        <p>{tr("KAMPACT объединяет студентов, университет и партнёров для развития кампуса.")}</p>
        <div className="lede-actions"><button className="action-dark" onClick={()=>go('feed')}>{tr("Все идеи")}<ArrowUpRight size={15}/></button>
        <button className="inline-link" onClick={()=>open('new')}><Plus size={15}/>{tr("Предложить идею")}</button></div>
      </header>
      {featured ? record(featured,true) : <p className="result-empty">{tr("Пока нет открытых идей.")}</p>}
    </div>
    <FirstSteps audience="guest" go={go}/>
    <details className="how-guide"><summary>{tr("Как работает KAMPACT")}<ChevronRight size={15} aria-hidden="true"/></summary><dl>{roles.map(([name,copy])=><div key={name}><dt>{tr(name)}</dt><dd>{tr(copy)}</dd></div>)}</dl></details>
    <div className="guest-notebook"><section className="campus-overview"><h2>{tr("Сейчас в кампусе")}</h2>{rollup}{active.slice(1).map(i=>record(i))}</section>{history}</div>
    {updates}
  </>
  const firstName=person.name.trim().split(/\s+/,1)[0]
  return <div className="student-home-mono">
    <header className="student-title"><div className="student-heading">
      {firstName && <p className="student-hello">{tr('Привет, {имя}!').replace('{имя}',()=>firstName)}</p>}
      <h1>{tr("Мой кампус")}</h1>
    </div><button className="action-dark" onClick={()=>open('new')}><Plus size={16}/>{tr("Предложить идею")}</button></header>
    {recommended && <small className="rec-reason">{tr("Вы поддерживали идеи этого направления")} · {tr(recommended.category)}</small>}
    {featured ? record(featured,true) : <p className="result-empty">{tr("Пока нет открытых идей.")}</p>}
    <FirstSteps audience="student" go={go}/>
    <div className="student-columns"><section className="participation-ledger">
      <header className="section-rule"><h2>{tr("Моё участие")}</h2><button className="inline-link" onClick={()=>go('mine')}>{tr("Мои идеи")} · {owned.length}<ArrowUpRight size={14}/></button></header>
      {owned.filter(i=>i.id!==featured?.id).slice(0,1).map(i=><div key={i.id} className="personal-entry"><small>KP-{i.number} · {tr(i.category)}</small><h3><button onClick={()=>open(i.id)}>{i.title}<ArrowUpRight size={15}/></button></h3><p>{i.benefit || i.description}</p><span className="record-stage">{tr(phase(i))}</span></div>)}
      <button className="ledger-link" onClick={()=>go('profile')}>{tr("Запись на испытания")}<b>{items.filter(i=>i.registrations?.includes(person.id) && i.status==='pilot').length}</b></button>
    </section>{history}</div>
    <section className="campus-rollup"><h2>{tr("Сейчас в кампусе")}</h2>{rollup}<button className="inline-link" onClick={()=>go('feed')}>{tr("Все идеи")}<ArrowUpRight size={14}/></button></section>
    {updates}
  </div>
}

export function University({items,open,go}:Props & {go:(view:View)=>void}) {
  const today=new Date().toLocaleDateString('sv-SE')
  const groups=[
    ['Оценка результата',items.filter(i=>i.status==='decision')],
    ['Модерация',items.filter(i=>i.status==='submitted')],
    ['На рассмотрении',items.filter(i=>i.status==='review' && !i.reviewHold && i.queued)],
    ['Новые предложения',items.filter(i=>i.status==='review' && !i.reviewHold && !i.queued)],
    ['Ожидают начала пилота',items.filter(i=>i.status==='pilot' && i.pilot?.startDate && i.pilot.startDate>today)],
    ['Активные пилоты',items.filter(i=>i.status==='pilot' && (!i.pilot?.startDate || i.pilot.startDate<=today))],
    ['Запросы на ресурсы',items.filter(i=>i.partnerNeed && ['review','pilot'].includes(i.status) && !i.offers?.some(o=>o.state==='Согласовано'))],
    ['Внедрено',items.filter(i=>['implemented','scaled'].includes(i.status))],
    ['Приостановлено',items.filter(i=>i.status==='review' && i.reviewHold)],
    ['Закрыта',items.filter(i=>i.status==='declined')],
  ] as const
  const [filter,setFilter]=useState('')
  const queue=filter?groups.filter(([label])=>label===filter):groups.slice(0,4)

  const categories = [...new Set(items.map(i=>i.category))].map(category=>({category,votes:items.filter(i=>i.category===category).reduce((n,i)=>n+i.supporters.length,0)})).sort((a,b)=>b.votes-a.votes)
  return <div className="university-desk"><div className="campus-stats">{[['На рассмотрении',groups[2][1].length,'Ожидают решения'],['В пилоте',items.filter(i=>i.status==='pilot').length,'Проверка решения'],['Внедрено',items.filter(i=>['implemented','scaled'].includes(i.status)).length,'Решения кампуса']].map(([t,n,caption])=><div key={t}><small>{tr(String(t))}</small><b>{n}</b><span>{tr(String(caption))}</span></div>)}</div>
    <section className="decision-list"><header className="section-rule"><h2>{tr("Очередь решений")}</h2><select aria-label={tr("Отбор по задаче")} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">{tr("Ближайшие решения")}</option>{groups.map(([label,rows])=><option key={label} value={label}>{tr(label)} · {rows.length}</option>)}</select></header>{queue.flatMap(([name,rows])=>rows.map(i=>
      <button key={i.id} className="decision-row" onClick={()=>open(i.id+(['submitted','review','pilot','decision'].includes(i.status)?'?tab=manage':''))}>
        <span className="decision-number">KP-{i.number}</span>
        <span className="decision-copy"><small><span className="record-category">{tr(i.category)}</span> · {tr(name)}</small><strong>{i.title}</strong><span>{i.benefit || i.description || i.suggestedSolution}</span><small>{[i.location,i.reviewDue && tr('Ответ до ')+dateLabel(i.reviewDue)].filter(Boolean).join(' · ')}</small></span>
        <span className="decision-votes">{voteCount(i.supporters.length)}{ i.pilot?.budget && <small>{tr("План · ")}{formatBudget(i.pilot.budget)}</small> }</span>
      </button>))}{queue.every(([,rows])=>!rows.length) && <p>{tr("Очередь пуста.")}</p>}</section><aside className="review-notes"><FirstSteps audience="admin" go={go}/><div className="responsible"><ShieldCheck size={18}/><strong>{tr("Кабинет ответственного")}</strong><p>{tr("Укажите основание решения, срок и критерий успеха пилота.")}</p></div><details className="management-tools"><summary>{tr("Отчёт")}</summary><aside>
      <section className="panel"><h2>{tr("Спрос по направлениям")}</h2>{categories.map(c=><p key={c.category}>{c.category} · {voteCount(c.votes)}</p>)}<button className="secondary-button" onClick={()=>window.print()}>{tr("Печать отчёта")}</button></section></aside></details></aside></div>
}

export function Business({items,commit,view,go,focusId}:Pick<Props,'items'|'commit'> & {view:View;go:(v:View,idea?:string)=>void;focusId:string|null}) {
  const [query,setQuery]=useState('')
  const available=items.filter(i=>['review','pilot'].includes(i.status))
  const offers=items.flatMap(i=>(i.offers || []).map(o=>({idea:i,offer:o})))
  if (['offers','partnerships','participation'].includes(view)) {
    const rows=offers.filter(({offer,idea})=>view==='offers' || (offer.state==='Согласовано' && (view!=='participation' || ['implemented','scaled'].includes(idea.status))))
    return <div className="personal-stack">{rows.map(({idea,offer})=><article key={offer.id} className="panel business-request"><small>{tr(campusNames[idea.campus ?? 'north'] || '')} · KP-{idea.number}</small><h2>{idea.title}</h2><b>{tr(offer.kind)} · {tr(offer.state)}</b><p>{offer.description}</p>{idea.benefit && <p>{idea.benefit}</p>}<p>{tr(phase(idea))}</p>{(idea.participationResult || view==='participation') && <p>{idea.participationResult || tr("Измерение пока не записано.")}</p>}</article>)}{!rows.length && <p className="result-empty">{tr("У этого профиля пока нет записей в разделе.")}</p>}</div>
  }
  if (view==='opportunities') return <div className="idea-grid">{available.map(i=><article className="panel" key={i.id}><small>{tr(campusNames[i.campus ?? 'north'] || '')} · {tr(i.category)}</small><h2>{i.title}</h2><p>{i.partnerNeed}</p>{i.benefit && <p>{i.benefit}</p>}<b>{tr(phase(i))}</b><button className="secondary-button" onClick={()=>go('requests',i.id)}>{tr("Посмотреть запрос")}</button></article>)}{!available.length && <p className="result-empty">{tr("Открытых инициатив пока нет.")}</p>}</div>
  const visible=available.filter(i=>(!focusId || i.id===focusId) && (i.category+' '+i.title+' '+i.partnerNeed).toLowerCase().includes(query.toLowerCase()))
  return <>{view==='partners' && <div className="metric-strip business-metrics">{([['requests','Открытые запросы',available.length],['offers','Мои предложения',offers.length],['partnerships','Согласовано',offers.filter(o=>o.offer.state==='Согласовано').length]] as const).map(([id,label,n])=><button key={id} onClick={()=>go(id)}><span>{tr(label)}</span><b>{n}</b></button>)}</div>}{focusId && <button className="text-action" onClick={()=>go('requests')}>{tr("Все запросы")}</button>}{view==='requests' && <label className="business-search">{tr("Сфера сотрудничества")}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr("Поиск по запросам университета")}/></label>}
    {view==='partners' && <FirstSteps audience="business" go={go}/>}
    {(view==='partners'?visible.slice(0,1):visible).map(i=><section key={i.id} className="panel business-request"><div className="request-brief"><div className="request-heading"><RoleMark audience="business" size={22}/><small>{tr(i.category)}{tr(" · Согласованный запрос")}</small><code className="request-id">KP-{i.number}</code></div><h2>{i.title}</h2><small>{tr("Университет «")}{tr(campusNames[i.campus ?? 'north'] || '')}» · {tr(phase(i))}</small><p><strong>{tr("Запрос университета")}</strong> · {i.partnerNeed}</p>{i.benefit && <p><strong>{tr("Польза для студентов")}</strong> · {i.benefit}</p>}{!cloud && <small>{tr('Поддержка')} · {i.publicVotes ?? 0}</small>}</div>
      {['review','pilot'].includes(i.status) && <form className="workspace-form" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form);if(await commit({type:'act',id:i.id,action:{type:'offer',id:makeId(),kind:String(f.get('kind')),description:String(f.get('description'))}})) form.reset()}}>
        <label>{tr("Формат участия")}<select name="kind">{['Оборудование','Эксперты','Услуги','Финансирование'].map(v=><option key={v} value={v}>{tr(v)}</option>)}</select></label>
        <label>{cloud?tr("Предложение ресурсов"):tr("Ресурсы и условия сотрудничества")}<textarea name="description" required maxLength={600}/></label><button className="action-dark">{tr("Предложить сотрудничество")}</button></form>}
      {i.offers?.map(o=><p key={o.id}><b>{tr(o.state)}</b> · {tr(o.kind)} · {o.description}</p>)}</section>)}
    {view==='partners' && visible.length>1 && <button className="text-action" onClick={()=>go('requests')}>{tr("Все запросы университетов")}</button>}
    {!visible.length && <p className="result-empty">{tr("Подходящих согласованных запросов пока нет.")}</p>}</>
}

export function Global({person,items,commit,changeCampus,open}:Props & {changeCampus?:()=>void}) {
  const [cases,setCases]=useState<GlobalCase[] | null>(null)
  const [campus,setCampus]=useState('')
  const [failed,setFailed] = useState(false)
  useEffect(()=>{let active=true;void repository.global(person).then(data=>{if(active){setCases(data);setFailed(false)}}).catch(()=>{if(active)setFailed(true)});return ()=>{active=false}},[person,items])
  const practices=cases?.map(c=>{
    if(!cloud)return c
    const source=items.find(i=>i.id===c.id && !i.publicCopy)
    return {...c,number:source?.number || c.number,measurement:c.measurement || source?.pilot,decision:c.decision || source?.decisionNote,
      adaptations:c.adaptations || items.filter(i=>i.sourceId===c.id).map(i=>({campus:i.campus || person.campus,status:i.status}))}
  })
  if (failed) return <p role="alert">{tr("Не удалось прочитать практики других кампусов. Проверьте хранилище браузера и обновите страницу.")}</p>
  if (!cases || !practices) return <p role="status">{tr("Загрузка практик…")}</p>
  return <section>{changeCampus && person.role==='admin' && <p className="panel"><button className="secondary-button" onClick={changeCampus}>{tr("Открыть кабинет другого демо-кампуса")} · {tr(campusNames[person.campus==='north'?'south':'north'])}</button></p>}{cases.length>0 && <label className="business-search">{tr("Университет")}<select value={campus} onChange={e=>setCampus(e.target.value)}><option value="">{tr("Все университеты")}</option>{[...new Set(cases.map(c=>c.campus ?? 'north'))].map(id=><option key={id} value={id}>{tr(campusNames[id] || id)}</option>)}</select></label>}{practices.filter(c=>!campus || (c.campus ?? 'north')===campus).map(c=><article key={c.id} className="panel global-case"><small>{cloud?tr("Практика"):tr("Демонстрационная практика")}{tr(" · Университет «")}{tr(campusNames[c.campus ?? 'north'] || '')}»</small>
    <h2>{c.title}</h2><p>{c.description}</p>{c.context && <p>{c.context}</p>}{items.some(i=>i.id===c.id) && <button className="inline-link" onClick={()=>open(c.id)}>{tr("Исходное досье")} {c.number && "· KP-"+c.number} ↗</button>}{c.measurement && <ImpactCompare pilot={c.measurement} decision={c.decision}/>}<dl>{c.resources && <><dt>{tr("Ресурсы")}</dt><dd>{c.resources}</dd></>}<dt>{tr(c.actualCost?"Фактические расходы, ₸":"Плановый бюджет")}</dt><dd>{formatBudget(c.cost)}</dd>{!c.measurement && <><dt>{tr("Результат")}</dt><dd>{c.result}</dd><dt>{tr("Опыт команды")}</dt><dd>{c.lesson}</dd></>}{c.recommendation && <><dt>{tr("Рекомендации")}</dt><dd>{c.recommendation}</dd></>}</dl>
    <PracticeRoute practice={c}/>{person.role==='admin' && (c.campus ?? 'north')!==person.campus && <button className="action-dark" disabled={items.some(i=>i.sourceId===c.id)} onClick={()=>void commit({type:'adopt',source:c.id})}>{items.some(i=>i.sourceId===c.id)?tr("Предложено в вашем кампусе"):tr("Предложить своему кампусу")}</button>}</article>)}
    {!cases.length && <p className="result-empty">{tr("После решения о масштабировании здесь появится практика кампуса.")}</p>}</section>
}

