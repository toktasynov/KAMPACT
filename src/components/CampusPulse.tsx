import { ArrowUpRight } from 'lucide-react'
import type { Initiative, HistoryEntry } from '../types'
import { dateLabel } from '../format'
import { historyText, t } from '../language'
import { statusLabels } from '../initiativeWorkflow'
import { publicationDate } from '../features/personal/personalData'
import { EventMark } from './EventMark'

export function CampusPulse({items,guest,open}:{items:Initiative[];guest:boolean;open:(id:string)=>void}) {
  const events=items.filter(i=>i.published).flatMap(idea=>{
    let history=idea.history
    if(guest || idea.publicCopy){
      const at=publicationDate(idea)
      const published:HistoryEntry={at,status:'review',stage:'Публикация',note:idea.description || idea.benefit || ''}
      history=at ? [published] : []
    }
    return history.map((event,index)=>({idea,event,index}))
  }).sort((a,b)=>b.event.at.localeCompare(a.event.at) || b.index-a.index).slice(0,3)
  return <section className="campus-pulse" aria-label="Campus Pulse">
    <header><h2>Campus Pulse</h2><span>{t('Последние изменения')}</span></header>
    {events.length ? <ol>{events.map(({idea,event,index})=><li key={idea.id+'-'+index}>
      <button onClick={()=>open(idea.id)}><time dateTime={event.at}>{dateLabel(event.at,true)}</time><EventMark event={event}/>
        <span className="pulse-copy"><small>{t(event.stage || statusLabels[event.status])}</small><strong>{idea.title}</strong>
        <span>{guest || idea.publicCopy ? event.note : historyText(event)}</span></span>
        <ArrowUpRight size={15} aria-hidden="true"/></button>
    </li>)}</ol> : <p>{t('Здесь появятся обновления опубликованных инициатив.')}</p>}
  </section>
}
