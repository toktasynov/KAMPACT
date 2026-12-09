import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronDown, Layers, type LucideIcon } from 'lucide-react'
import { t } from '../language'
import { RoleArtwork, type Audience } from './RoleArtwork'
import type { View } from '../types'

const groups = ['main', 'personal', 'projects', 'management'] as const
type Group = typeof groups[number]
const labels: Record<Group, string> = {main:'Основное', personal:'Моё', projects:'Проекты', management:'Управление'}
const groupOf: Record<View, Group> = {
  about:'main', home:'main', campus:'main', feed:'main', overview:'main', partners:'main', opportunities:'main',
  mine:'personal', saved:'personal', alerts:'personal', profile:'personal', settings:'personal', offers:'personal',
  inProgress:'projects', library:'projects', global:'projects', active:'projects', lab:'projects',
  requests:'projects', partnerships:'projects', participation:'projects',
  moderation:'management', reviewQueue:'management', resources:'management', agreements:'management', analytics:'management',
}

type Props = {
  entries: {id:View;label:string}[]
  current: View
  audience: Audience
  icons: Partial<Record<View,LucideIcon>>
  navigate: (view:View)=>void
  unread: number
}

export function WorkspaceNavigation({entries,current,audience,icons,navigate,unread}:Props) {
  const id=useId()
  const storageKey='kampact.nav.groups.'+audience
  const [expanded,setExpanded]=useState<Group[]>(()=>{
    try {
      const value=JSON.parse(localStorage.getItem(storageKey) || 'null')
      if(Array.isArray(value))return groups.filter(group=>value.includes(group))
    } catch { /* Navigation also works without browser storage. */ }
    return [groupOf[current]]
  })
  function toggle(group:Group) {
    const next=expanded.includes(group)?expanded.filter(g=>g!==group):[...expanded,group]
    setExpanded(next)
    try { localStorage.setItem(storageKey,JSON.stringify(next)) } catch { /* Keep this visit's choice. */ }
  }
  const visible=groups.filter(group=>entries.some(entry=>groupOf[entry.id]===group))
  const links=useRef<HTMLDivElement>(null)
  const last=useRef<{view:View;offset:number}|null>(null)
  useLayoutEffect(()=>{
    const root=links.current
    const mark=root?.querySelector<HTMLElement>('.nav-location')
    if(!root || !mark || !mark.getClientRects().length){last.current=null;return}
    const offset=mark.getBoundingClientRect().top-root.getBoundingClientRect().top
    const previous=last.current
    last.current={view:current,offset}
    if(previous && previous.view!==current && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      const animation=mark.animate([{transform:'translateY('+(previous.offset-offset)+'px)'},{transform:'none'}],{duration:170,easing:'cubic-bezier(.2,.74,.23,1)'})
      return ()=>animation.cancel()
    }
  },[current,expanded])
  const room=entries.filter(entry=>!expanded.includes(groupOf[entry.id])).length / Math.max(entries.length,1)
  return <div style={{'--rail-room':room} as CSSProperties} ref={links} className="workspace-links grouped-links" data-folded={visible.some(group=>!expanded.includes(group))}>
    {visible.map(group=>{
      const open=expanded.includes(group)
      const active=entries.find(entry=>entry.id===current && groupOf[entry.id]===group)
      return <div key={group} className="nav-section">
        <button type="button" className="nav-toggle" aria-expanded={open} aria-controls={id+group} onClick={()=>toggle(group)} data-current-group={!!active}>
          <span>{t(labels[group])}</span><ChevronDown size={14} aria-hidden="true"/>
          {!open && active && <small>{t(active.label)}</small>}
          {!open && active && <i className="nav-location" aria-hidden="true"/>}
        </button>
        <div id={id+group} className="nav-disclosure" data-open={open} inert={!open}>
          <div className="nav-clip"><div className="group-items">
            {entries.filter(entry=>groupOf[entry.id]===group).map(entry=>{
              const Icon=icons[entry.id] ?? Layers
              return <button type="button" key={entry.id} className={'nav-item'+(current===entry.id?' active':'')} aria-current={current===entry.id?'page':undefined} onClick={()=>navigate(entry.id)}>
                <Icon size={16} aria-hidden="true"/><span>{t(entry.label)}</span>
                {current===entry.id && open && <i className="nav-location" aria-hidden="true"/>}
                {entry.id==='alerts' && unread>0 && <span className="unread-count">{unread}</span>}
              </button>
            })}
          </div></div>
        </div>
      </div>
    })}
    <RoleArtwork audience={audience}/>
  </div>
}
