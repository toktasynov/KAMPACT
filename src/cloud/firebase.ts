import { initializeApp } from 'firebase/app'
import { initializeAuth, browserSessionPersistence, connectAuthEmulator, signOut } from 'firebase/auth'
import type { PersonalData, PersonalEdit } from '../features/personal/personalData'
import type { InitiativeRepository,Command } from '../storage'

async function initialize() {
  const hosted=import.meta.env.MODE==='spark'
  const response=await fetch(hosted?'/__/firebase/init.json':'/api/config',{cache:'no-store'})
  if (!response.ok) throw Error('Не удалось подключиться к сервису кампуса.')
  const config=await response.json()
  if (!config.projectId || !config.apiKey) throw Error('Проверьте адрес API кампуса.')
  const app=initializeApp({apiKey:config.apiKey,projectId:config.projectId,authDomain:config.authDomain})
  const auth=initializeAuth(app,{persistence:browserSessionPersistence})
  const emulator=hosted ? config.projectId==='demo-kampact' && ['localhost','127.0.0.1'].includes(location.hostname) : config.emulator===true
  if (emulator) {
    connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
  }
  return {auth,app,emulator}
}
let ready: ReturnType<typeof initialize> | undefined
export function firebase() {return ready ??=initialize().catch(e=>{ready=undefined;throw e})}
export async function request(path:string,init?:RequestInit) {
  const {auth}=await firebase(),user=auth.currentUser
  if (!user) throw Error('Войдите в аккаунт.')
  const response=import.meta.env.MODE==='spark'
    ? await (await import('./spark')).dispatch((await database()).db,user,path,init)
    : await fetch(path,{...init,cache:'no-store',headers:{...init?.headers,Authorization:'Bearer '+await user.getIdToken()}})
  if (!response.ok) {
    if (response.status===401 && auth.currentUser===user) await signOut(auth)
    if (response.status===403 && path!=='/api/session') window.dispatchEvent(new Event('kampact:access'))
    throw Object.assign(Error((await response.json().catch(()=>({}))).error || 'Не удалось связаться с сервером.'),{status:response.status})
  }
  if (auth.currentUser!==user) throw Error('Аккаунт изменился.')
  return response
}
function serialize(cmd:Command,uid:string) {
  if (cmd.type!=='create') return cmd
  const {id,title,category,description,benefit,location,resources,estimate,problem,materials,members}=cmd.initiative
  return {type:'create',idea:{id,title,category,description,benefit,location,resources,estimate,problem,materials:materials || [],participate:!!members?.includes(uid)}}
}
export const remote:InitiativeRepository={
  list:async()=> (await request('/api/list')).json(),
  threshold:async()=> (await request('/api/threshold')).json(),
  global:async()=>{
    const rows=await (await request('/api/global')).json()
    const {campusNames}=await import('../initiativeWorkflow')
    for (const row of rows) campusNames[row.campus]=row.campusName
    return rows
  },
  execute:async(person,cmd)=>{
    const command=serialize(cmd,person.id)
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(command)))
    const key='kampact.pending.'+person.id+'.'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
    let requestId=sessionStorage.getItem(key)
    if (!requestId) {requestId=crypto.randomUUID();sessionStorage.setItem(key,requestId)}
    const body=JSON.stringify({requestId,command})
    const send=()=>request('/api/commands',{method:'POST',headers:{'Content-Type':'application/json'},body})
    try {
      let response
      try {response=await send()} catch(e) {if (!(e instanceof TypeError)) throw e;response=await send()}
      const rows=await response.json()
      sessionStorage.removeItem(key)
      return rows
    } catch(e) {
      const status=(e as {status?:number}).status
      if(status && status>=400 && status<500) sessionStorage.removeItem(key)
      throw e
    }
  }
}
async function watchDatabase() {
  const [{app,emulator},sdk]=await Promise.all([firebase(),import('firebase/firestore')])
  const db=sdk.initializeFirestore(app,{})
  if(emulator)sdk.connectFirestoreEmulator(db,'127.0.0.1',8080)
  return {db,doc:sdk.doc,onSnapshot:sdk.onSnapshot}
}
let watching:ReturnType<typeof watchDatabase> | undefined
export function database(){return watching ??= watchDatabase().catch(e=>{watching=undefined;throw e})}
export async function signals(campus:string,global:boolean,refresh:()=>void,failed:()=>void) {
  const {db,doc,onSnapshot}=await database()
  let timer:number|undefined
  const changed=()=>{if(timer===undefined)timer=window.setTimeout(()=>{timer=undefined;refresh()},40)}
  const callbacks=[onSnapshot(doc(db,'campusSignals',campus),changed,failed)]
  if (global) callbacks.push(onSnapshot(doc(db,'globalSignals','current'),changed,failed))
  return ()=>{clearTimeout(timer);callbacks.forEach(stop=>stop())}
}
export async function privateData():Promise<{data:PersonalData;version:number}> {
  return (await request('/api/personal')).json()
}
export async function editPrivate(edit:PersonalEdit) {
  for(let attempt=0;;attempt++) {
    const previous=await privateData(),data=edit(previous.data)
    try {
      await request('/api/personal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:previous.version,data})})
      return data
    } catch(e){if((e as {status?:number}).status!==409 || attempt>=3)throw e}
  }
}
export async function privateSignal(uid:string,refresh:()=>void,failed:()=>void) {
  const {db,doc,onSnapshot}=await database()
  return onSnapshot(doc(db,'personalSignals',uid),refresh,failed)
}
export async function downloadMaterial(path:string,name:string) {
  if (!/^\/api\/material\/[\w-]+\/[0-2]$/.test(path)) throw Error('Некорректный адрес вложения.')
  const blob=await (await request(path)).blob(),url=URL.createObjectURL(blob)
  const link=document.createElement('a')
  link.href=url;link.download=name;link.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),1500)
}
