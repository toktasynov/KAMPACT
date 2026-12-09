import { useEffect, useId, useRef, useState } from 'react'
import { ArrowUpRight, CornerDownLeft, FileText, Layers, Search, X } from 'lucide-react'
import { searchIdeas } from '../features/personal/personalData'
import {recentIdeas} from '../features/personal/recentIdeas'
import { phase } from '../initiativeWorkflow'
import { t } from '../language'
import type { Initiative, View } from '../types'

function Highlight({text,query}:{text:string;query:string}) {
  const start=query ? text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase()) : -1
  return start<0 ? <>{text}</> : <>{text.slice(0,start)}<mark>{text.slice(start,start+query.length)}</mark>{text.slice(start+query.length)}</>
}

type Props={
  recentKey:string; items:Initiative[]; sections:{id:View;label:string}[]; personId:string
  navigate:(view:View)=>void; open:(id:string)=>void
}
export function QuickSearch({recentKey,items,sections,personId,navigate,open}:Props) {
  const dialog=useRef<HTMLDialogElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const input=useRef<HTMLInputElement>(null)
  const [shown,setShown]=useState(false)
  const [text,setText]=useState('')
  const [index,setIndex]=useState(0)
  const id=useId()
  const query=text.trim()
  const show=()=>{
    if(document.querySelector('dialog[open]'))return
    setText('');setIndex(0);setShown(true)
    dialog.current?.showModal();input.current?.focus()
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent) {
      if((e.ctrlKey || e.metaKey) && e.code==='KeyK' && !e.altKey && !e.isComposing){
        if(document.querySelector('dialog[open]') && !dialog.current?.open)return
        e.preventDefault()
        if(dialog.current?.open) input.current?.focus()
        else show()
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[])
  const ideas=shown ? searchIdeas(items,{search:query,category:'',stage:'',since:'',order:'new'},i=>
    [t(i.category),t(phase(i)),i.authorId===personId?t('Мои идеи'):''].join(' ')
  ).slice(0,query?20:3) : []
  const pages=sections.filter(s=>t(s.label).toLocaleLowerCase().includes(query.toLocaleLowerCase())).slice(0,query?sections.length:4)
  const recent=!query && shown?recentIdeas(recentKey).flatMap(id=>items.filter(i=>i.id===id)):[]
  const hits=[
    ...recent.map(i=>({key:"r-"+i.id,title:i.title,meta:"KP-"+i.number,kind:"recent",act:()=>open(i.id)})),
    ...ideas.filter(i=>!recent.some(r=>r.id===i.id)).map(i=>({key:'i-'+i.id,title:i.title,meta:'KP-'+i.number+' · '+t(phase(i))+(i.authorId===personId?' · '+t('Мои идеи'):''),kind:'idea',act:()=>open(i.id)})),
    ...pages.map(s=>({key:'v-'+s.id,title:t(s.label),meta:'',kind:'section',act:()=>navigate(s.id)})),
  ]
  const active=Math.min(index,hits.length-1)
  function select(n:number){if(hits[n]){dialog.current?.close();hits[n].act()}}
  useEffect(()=>{
    if(shown && active>=0)document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'})
  },[shown,active,id])
  return <>
    <button ref={trigger} className="search-launch" type="button" aria-label={t('Быстрый поиск')} aria-haspopup="dialog" onClick={show}>
      <Search size={16}/><span>{t('Поиск')}</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd>
    </button>
    <dialog ref={dialog} className="quick-search" aria-labelledby={id+'-title'} onClick={e=>{if(e.target===dialog.current)dialog.current?.close()}}
      onClose={()=>{setShown(false);if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true})}}>
      <div className="search-sheet"><header><h2 id={id+'-title'}>{t('Быстрый поиск')}</h2><button type="button" aria-label={t('Закрыть')} onClick={()=>dialog.current?.close()}><X size={18}/></button></header>
        <label className="search-field"><Search size={19}/><input ref={input} role="combobox" aria-expanded={shown} aria-controls={id+'-list'} aria-autocomplete="list"
          aria-activedescendant={active>=0?id+'-'+active:undefined} aria-label={t('Название, номер проекта или раздел')} placeholder={t('Название, номер проекта или раздел')}
          value={text} onChange={e=>{setText(e.target.value);setIndex(0)}} onKeyDown={e=>{
            if(e.nativeEvent.isComposing)return
            if(['ArrowDown','ArrowUp'].includes(e.key) && hits.length){e.preventDefault();setIndex((active+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length)}
            if(e.key==='Enter' && active>=0){e.preventDefault();select(active)}
          }}/></label>
        <div className="search-results" id={id+'-list'} role="listbox" aria-label={t('Результаты поиска')}>
          {(['recent','idea','section'] as const).map(kind=>{
            const first=hits.findIndex(hit=>hit.kind===kind)
            if(first===-1)return null
            const title=t(kind==='recent'?'Недавно просмотренные':kind==='idea'?'Инициативы':'Разделы')
            return <div key={kind} role="group" aria-label={title}><p aria-hidden="true">{title}</p>{hits.filter(hit=>hit.kind===kind).map((hit,n)=>
              <button type="button" key={hit.key} role="option" tabIndex={-1} id={id+'-'+(first+n)} aria-selected={active===first+n} onClick={()=>select(first+n)}>
                {kind!=='section'?<FileText size={17}/>:<Layers size={17}/>}<span><strong><Highlight text={hit.title} query={query}/></strong>
                {hit.meta && <small><Highlight text={hit.meta} query={query}/></small>}</span>{active===first+n?<CornerDownLeft size={15}/>:<ArrowUpRight size={14}/>}
              </button>)}</div>
          })}
        </div>
        {!hits.length && <p className="search-empty" role="status">{t('Совпадений нет. Попробуйте другое название или номер KP.')}</p>}
      </div>
    </dialog>
  </>
}
