import type {HistoryEntry} from './types'
import copy from './translations.json'
export type Language='ru'|'kk'|'en'
let selected: Language=readLanguage()
function readLanguage():Language {
  try {const saved=localStorage.getItem('kampact.language');if(saved==='en'||saved==='kk')return saved}catch{/* Storage can be unavailable. */}
  return 'ru'
}
export const language=()=>selected
export function t(text:string):string {
  const lang=language()
  if(lang==='ru')return text
  const key=text.trim(),entry=(copy as Record<string,string[]>)[key]
  return Array.isArray(entry)?text.replace(key,()=>entry[lang==='kk'?0:1]):text
}
// These stages are produced by the workflow and never use a participant's text as their note.
const generatedStages=new Set(['Интерес','Участие в испытании','Доработка','Команда','Поддержка сообщества','Партнёрство','Оценка','Согласование'])
export function historyText(event:HistoryEntry){
  if(generatedStages.has(event.stage || ''))return t(event.note)
  if(event.stage==='Передано на рассмотрение' && !event.actorId)return t(event.note)
  if(event.stage==='Назначен ответственный')return event.note.replace(/ · срок ответа (\d{4}-\d{2}-\d{2})$/,(_,day)=>' · '+t('Срок ответа')+' '+day)
  if(event.stage==='Правила голосования' || event.stage==='Передано на рассмотрение')
    return event.note.replace(/^Порог для этой аудитории: (\d+)\. /,(_,number)=>t('Порог для аудитории идеи')+' · '+number+'. ')
  if(!event.stage && event.status==='submitted' && ['Предложена самостоятельная идея.','Практика Global предложена кампусу.'].includes(event.note))return t(event.note)
  if(!event.stage && event.status==='decision' && event.note.startsWith('Измерение: '))return t('Измерение пилота')+' · '+event.note.slice('Измерение: '.length)
  if(!event.stage && event.status==='pilot')return event.note.replace(/^Согласован пилот\. /,t('Пилот согласован')+'. ').replace(/\. Бюджет: ([\d\s₸,.]+)\. Цель: /,'. '+t('Бюджет')+': $1. '+t('Цель')+': ')
  return event.note
}
export function LanguageMenu(){
  return <select className="language-menu" aria-label="Русский / Қазақша / English" value={language()} onChange={e=>{
    selected=e.target.value as Language
    document.documentElement.lang=selected
    try{localStorage.setItem('kampact.language',selected)}catch{/* Keep the choice for this visit. */}
    window.dispatchEvent(new Event('kampact:language'))
  }}><option value="ru">Русский</option><option value="kk">Қазақша</option><option value="en">English</option></select>
}
