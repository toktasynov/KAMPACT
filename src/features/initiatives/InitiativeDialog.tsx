import {t as tr} from '../../language'
import {publicSite} from '../../publicSite'
import { cloud } from '../../runtime'
import { DemandAnalysis, ImpactCompare } from '../../components/ImpactEvidence'
import { PrintFile } from '../../components/PrintFile'
import { Copy, Link2 } from 'lucide-react'
import { SaveButton } from '../personal/PersonalPages'
import { useEffect,useRef,useState } from 'react'
import { AuthorEdit } from './AuthorEdit'
import { ImpactLine } from '../../components/ImpactLine'
import { ProjectFile } from '../../components/ProjectFile'
import { ImpactStamp } from '../../components/ImpactStamp'
import { canParticipate, people, type Action, type Person } from '../../initiativeWorkflow'
import { makeId } from '../../storage'
import type { Initiative, ContributionKind } from '../../types'
import { PilotActions } from '../admin/PilotActions'

export function InitiativeDialog({ item, items, person, close, act, saved, toggleSave, tab, selectTab, guestAction, readOnly=false,intent }: {
  readOnly?:boolean; intent?:string|null; guestAction?:(target:string)=>void; saved:boolean; toggleSave:()=>void; tab:string|null; selectTab:(tab:string)=>void
  items:Initiative[]; item: Initiative; person: Person; close: () => void; act: (action: Action) => Promise<boolean>
}) {
  const sections:Record<string,string>={description:'Описание',discussion:'Обсуждения',alternatives:'Альтернативы',history:'История'}
  if(!readOnly && person.role==='admin') sections.manage='Управление'
  const section=sections[tab || 'description'] || 'Описание'
  const [linkState,setLinkState]=useState('')
  const [numberMessage,setNumberMessage]=useState('')
  const url=(cloud ? publicSite+'account' : location.origin+location.pathname)+'#demo/'+encodeURIComponent(item.id)
  const sectionRef=useRef<HTMLElement>(null)
  useEffect(()=>{
    const selectors:Record<string,string>={vote:'[data-action="vote"]',save:'.dossier-tools button',join:'[data-action="join"]',suggest:'textarea[name="solution"]'}
    if(intent && selectors[intent])sectionRef.current?.querySelector<HTMLElement>(selectors[intent])?.focus()
  },[intent])
  const open = !readOnly && (canParticipate(item, person) || (!!guestAction && item.status==='review'))
  const focusAction=(selector:string)=>sectionRef.current?.querySelector<HTMLElement>(selector)?.focus()
  const next=person.role==='admin' && !readOnly && !['scaled','declined'].includes(item.status) ? {label:'К действиям университета',run:()=>selectTab('manage')}
    : open && (item.authorId!==person.id || item.supporters.includes(person.id)) ? {label:'К голосованию',run:()=>focusAction('[data-action="vote"]')}
    : !cloud && !item.publicCopy && !readOnly && item.status==='pilot' && person.role==='student' ? {label:'К записи на испытание',run:()=>focusAction('[data-action="enrol"]')}
    : !item.publicCopy && item.history.length ? {label:'Посмотреть историю',run:()=>selectTab('history')} : undefined
  return <main className="idea-page" ref={sectionRef}>
    <button className="return-link" onClick={close}>{tr("← Вернуться в кабинет")}</button>
    <header className="idea-page-title"><small>{tr("Паспорт идеи")} · <code data-open-file-number>KP-{item.number}</code></small><h1>{item.title}</h1><div className="dossier-tools"><PrintFile item={item} demo={!cloud} publicOnly={!!guestAction || !!item.publicCopy}/><button className="secondary-button" onClick={async()=>{try{await navigator.clipboard.writeText("KP-"+item.number);setNumberMessage("Номер скопирован")}catch{setNumberMessage("KP-"+item.number)}}}><Copy size={15}/>{tr("Скопировать номер")}</button>{numberMessage && <small role="status">{tr(numberMessage)}</small>}{!readOnly && person.role==='student' && <SaveButton saved={saved} change={toggleSave}/>}<button className="secondary-button" onClick={async()=>{try {await navigator.clipboard.writeText(url);setLinkState('Ссылка скопирована')} catch {setLinkState('Выделите и скопируйте адрес')}}}><Link2 size={16}/>{cloud?tr("Скопировать ссылку"):tr("Скопировать локальную ссылку")}</button></div>{linkState && <p role="status">{tr(linkState)}. {cloud?tr("Для открытия потребуется доступ к этому досье."):tr("Досье доступно в браузере с этой записью и подходящим демо-профилем.")} {linkState.startsWith('Выделите') && <input aria-label={tr("Локальный адрес досье")} readOnly value={url} onFocus={e=>e.target.select()}/>}</p>}</header>
    <ImpactStamp item={item}/>
    <nav className="page-tabs" aria-label={tr("Разделы досье")}>{Object.entries(sections).map(([id,t])=><button key={id} aria-current={section===t ? 'page' : undefined} onClick={()=>selectTab(id)}>{tr(String(t))}</button>)}</nav>
    <div key={section} className="tab-content">
    {section === 'История' && <section className="panel"><ImpactLine item={item}/></section>}
    {section === 'Управление' && person.role === 'admin' && <>{item.status==='decision' && item.pilot && <ImpactCompare pilot={item.pilot}/>}<PilotActions item={item} act={act}/></>}
    {section==='Управление' && !cloud && item.published && items.some(i=>i.published && i.id!==item.id && !item.relatedIds?.includes(i.id)) && <form className="panel workspace-form" onSubmit={e=>{e.preventDefault();void act({type:'link',other:String(new FormData(e.currentTarget).get('related'))})}}>
      <label>{tr("Связать похожие идеи")}<select name="related">{items.filter(i=>i.published && i.id!==item.id && !item.relatedIds?.includes(i.id)).map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label><button className="secondary-button">{tr("Связать")}</button></form>}
    {section === 'Описание' && <>
    <ProjectFile item={item} next={next}/>{!item.publicCopy && item.pilot && <ImpactCompare pilot={item.pilot} decision={item.decisionNote}/>}{item.sourceId && <a className="activity" href="#demo/view/global">{tr('Исходная практика в Global')} ↗</a>}{items.filter(i=>i.published && item.relatedIds?.includes(i.id)).map(i=><a className="activity" key={i.id} href={"#demo/"+i.id}>{tr("Связанная идея")} · {i.title}</a>)}{item.publicCopy && item.decisionNote && <section className="panel"><h3>{tr('Результат')}</h3><p>{item.decisionNote}</p></section>}
    {item.authorId === person.id && person.role === 'student' && ['submitted','review'].includes(item.status) && <AuthorEdit item={item} act={act}/>}
    {!item.publicCopy && ['decision','implemented','scaled'].includes(item.status) && <section className="panel"><h3>{tr("Опрос о пользе проекта")}</h3>
      <p>{tr("Ответов студентов: ")}{Object.keys(item.evaluations ?? {}).length}</p>
      {!readOnly && !guestAction && person.role === 'student' && <form className="workspace-form" onSubmit={e=>{e.preventDefault();void act({type:'evaluate',response:String(new FormData(e.currentTarget).get('response'))})}}>
        <label>{tr("Что изменилось для вас?")}<textarea name="response" maxLength={600} required defaultValue={item.evaluations?.[person.id]}/></label><button className="secondary-button">{tr("Сохранить отзыв")}</button></form>}
      {person.role === 'admin' && Object.values(item.evaluations ?? {}).map((r,i)=><p key={i}>{r}</p>)}</section>}
    {!item.publicCopy && <DemandAnalysis item={item} local={!cloud}/>}
    {!cloud && !item.publicCopy && (item.status==="pilot" || (item.status==="review" && person.role==="student" && !readOnly)) && <section className="panel">
      {person.role==='student' && !readOnly && item.status==='review' && <button className="secondary-button" aria-pressed={!!item.interested?.includes(person.id)} onClick={()=>guestAction?guestAction('intent=interest'):void act({type:'interest',active:!item.interested?.includes(person.id)})}>{tr(item.interested?.includes(person.id)?"Отозвать интерес":"Планирую пользоваться")}</button>}
      {item.status==='pilot' && <><p>{tr("Записались на испытание")} · {item.registrations?.length??0}{item.pilot?.capacity?' / '+item.pilot.capacity:''}</p>{person.role==='student' && !readOnly && <button className="secondary-button" data-action="enrol" onClick={()=>guestAction?guestAction('intent=enrol'):void act({type:'enrol',active:!item.registrations?.includes(person.id)})}>{tr(item.registrations?.includes(person.id)?"Отменить запись":"Записаться на испытание")}</button>}</>}
      </section>}
    <section className="file-discussion participation"><div><h3>{tr("Поддержка · ")+(item.publicVotes ?? item.supporters.length)}</h3>
      {person.role === 'student' && item.authorId === person.id && !item.supporters.includes(person.id) && <p>{tr("Вашу идею поддерживают другие студенты.")}</p>}
      {open && (item.authorId !== person.id || item.supporters.includes(person.id)) && <button className="secondary-button" data-action="vote" aria-pressed={item.supporters.includes(person.id)} onClick={() => guestAction ? guestAction('intent=vote') : void act({ type:'support', active: !item.supporters.includes(person.id) })}>
        {item.supporters.includes(person.id) ? tr("Снять поддержку") : tr("Поддержать идею")}
      </button>}
      </div><div><h3>{item.publicCopy?tr('Команда'):tr("Команда · ")+(item.members?.length ?? 0)}</h3>
      {cloud && item.members?.map(uid=><p key={uid}>{uid===item.authorId ? item.author : item.history.find(e=>e.actorId===uid)?.actor || tr("Участник команды")}</p>)}
      {!cloud && people.filter(p=>p.campus===(item.campus ?? 'north') && item.members?.includes(p.id)).map(p=><p key={p.id}>{p.name}</p>)}
      {!readOnly && person.role === 'student' && item.published && ['review','pilot','implemented','scaled'].includes(item.status) &&
        <button className="secondary-button" data-action="join" onClick={()=>guestAction ? guestAction('intent=join') : void act({ type:'join', active: !item.members?.includes(person.id) })}>{item.members?.includes(person.id) ? tr("Выйти из команды") : tr("Присоединиться к реализации")}</button>}
    </div></section></>}
    {['Обсуждения','Альтернативы'].includes(section) && <section className="file-discussion panel">
      <h3>{section === 'Обсуждения' ? tr("Дополнения и ответы") : tr("Варианты реализации")}</h3>
      {!item.solutions.some(s=>section === 'Обсуждения' ? s.kind==='addition' : s.kind!=='addition' && s.kind!=='author') && !(section==='Обсуждения' && item.history.some(e=>e.stage==='Ответ университета')) && <p className="empty-note">{section==='Обсуждения' ? tr("Здесь появятся дополнения участников и ответы университета.") : tr("Других вариантов реализации пока нет.")}</p>}
      {section === 'Обсуждения' && item.history.filter(e=>e.stage==='Ответ университета').map((e,i)=><p key={i}><b>{tr("Университет")}</b> · {e.note}</p>)}
      {section === 'Обсуждения' && !readOnly && person.role === 'admin' && <form className="workspace-form" onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await act({type:'reply',note:String(new FormData(f).get('note'))}))f.reset()}}>
        <label>{tr("Ответ автору")}<textarea name="note" required/></label><button className="secondary-button">{tr("Оставить ответ")}</button></form>}

      {item.solutions.filter(s=>section === 'Обсуждения' ? s.kind === 'addition' : s.kind !== 'addition' && s.kind !== 'author').map(s => <p key={s.id}><b>{s.kind === 'addition' ? tr("Дополнение") : tr("Вариант реализации")} · {s.author}</b> · {s.description}</p>)}
      {open && guestAction && <button className="secondary-button" onClick={()=>guestAction('tab='+tab+'&intent=suggest')}>{section==='Альтернативы'?tr("Предложить альтернативу"):tr("Добавить предложение")}</button>}
      {open && !guestAction && <form className="inline-form" onSubmit={async e => {
        e.preventDefault()
        const form = e.currentTarget
        const description = String(new FormData(form).get('solution') ?? '')
        const kind: ContributionKind = section === 'Обсуждения' ? 'addition' : 'alternative'
        if (await act({ type:'suggest', kind, id:makeId(), description })) form.reset()
      }}><label>{tr("Ваше предложение")}<textarea name="solution" maxLength={1500} required/></label><button className="secondary-button">{tr("Добавить предложение")}</button></form>}
    </section>}
    </div>
  </main>
}
