import { useSyncExternalStore } from 'react'
import { people } from './initiativeWorkflow'
import { readPersonal, type PersonalData } from './features/personal/personalData'

export type ThemeChoice = PersonalData['theme']
const key = 'kampact.appearance'
const system = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<()=>void>()

function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(key)
    if(saved==='light' || saved==='dark' || saved==='system')return saved
    // Carry the previous student setting forward once for existing demo browsers.
    return readPersonal(people[0]).theme
  } catch { return 'system' }
}
let choice = readChoice()
function apply() {
  const dark = choice==='dark' || (choice==='system' && system.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#141414':'#f9f9f7')
}
apply()
system.addEventListener('change', apply)
window.addEventListener('storage', e=>{
  if(e.key!==key && e.key!==null)return
  choice=readChoice()
  apply()
  listeners.forEach(notify=>notify())
})
export function setTheme(value:ThemeChoice) {
  choice=value
  try { localStorage.setItem(key,value) } catch { /* Keep this session's choice. */ }
  apply()
  listeners.forEach(notify=>notify())
}
function subscribe(notify:()=>void) {
  listeners.add(notify)
  return ()=>{listeners.delete(notify)}
}
export const useTheme = ()=>useSyncExternalStore(subscribe,()=>choice)
