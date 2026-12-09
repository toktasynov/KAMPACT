import { createHash, randomUUID } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import { canRead, transition } from '../src/initiativeWorkflow.ts'
import { visible } from '../src/storage.ts'
import { bytesFor, RequestError } from './input.mjs'

const deny = () => { throw new RequestError(403,'Действие недоступно для этого аккаунта.') }
const missing = () => { throw new RequestError(404,'Идея недоступна.') }
const digest = s => createHash('sha256').update(s).digest('hex')
const collections = ['history','solutions','supporters','members','offers']
export async function member(tx,db,uid) {
  const m=(await tx.get(db.collection('memberships').doc(uid))).data()
  if (!m?.active || !['student','admin','business'].includes(m.role)) throw new RequestError(403,'Доступ ожидает подтверждения университетом.')
  return {id:uid,name:m.name,campus:m.campus,role:m.role}
}
function entries(row) {
  const result=new Map()
  for (const kind of collections) (row[kind] || []).forEach((value,index)=>{
    const id=kind==='history' ? String(index) : digest(typeof value==='string' ? value : value.id)
    result.set(kind+'-'+id,{kind,value,index})
  })
  return result
}
async function hydrate(tx,snap) {
  const row={...snap.data(),history:[],solutions:[],supporters:[],members:[],offers:[]}
  const parts=await tx.get(snap.ref.collection('parts'))
  for (const doc of parts.docs.map(d=>d.data()).sort((a,b)=>a.index-b.index)) row[doc.kind].push(doc.value)
  delete row.contentRevision
  delete row.historyCount
  delete row.voteCount
  return row
}
function persist(tx,ref,row,previous={}) {
  const core={...row,contentRevision:randomUUID(),voteCount:row.supporters.length,historyCount:row.history.length}
  for (const kind of collections) delete core[kind]
  tx.set(ref,core)
  const before=entries(previous), after=entries(row), parts=ref.collection('parts')
  for (const [id,value] of after) {
    if (JSON.stringify(before.get(id))!==JSON.stringify(value)) tx.set(parts.doc(id),value)
  }
  for (const id of before.keys()) if (!after.has(id)) tx.delete(parts.doc(id))
}
// Cache hydrated parts only after the transaction reads the current core and checks visibility.
const cachedRows=new Map()
let cacheBytes=0
async function listRow(tx,snap) {
  const revision=snap.get('contentRevision')
  if(!revision)return hydrate(tx,snap)
  const key=snap.ref.path+'@'+revision
  const hit=cachedRows.get(key)
  if(hit)return hit.row
  const row=await hydrate(tx,snap),size=Buffer.byteLength(JSON.stringify(row))
  if(size<=1024*1024 && !cachedRows.has(key)) {
    cachedRows.set(key,{row,size})
    cacheBytes+=size
    while(cacheBytes>12*1024*1024 || cachedRows.size>128) {
      const oldest=cachedRows.keys().next().value
      cacheBytes-=cachedRows.get(oldest).size
      cachedRows.delete(oldest)
    }
  }
  return row
}
function summary(row) {
  return {id:row.id,campus:row.campus,title:row.title,category:row.category,description:row.description,benefit:row.benefit,
    cost:row.pilot?.budget || 'Не указана',result:row.pilot?.result==null?'Не измерено':[row.pilot.result,row.pilot.unit].join(' '),lesson:row.pilot?.observation || ''}
}
export function query(db,uid,kind,withStamp=false) {
  return db.runTransaction(async tx=>{
    const person=await member(tx,db,uid), campus=(await tx.get(db.collection('campuses').doc(person.campus))).data()
    if (!campus) deny()
    if (kind==='session') {
      const membership=await tx.get(db.doc('memberships/'+uid))
      if(membership.get('admission')==='open'){
        const application=await tx.get(db.doc('studentApplications/'+uid))
        return {...person,campusName:campus.name,admission:'open',university:application.get('university')}
      }
      return {...person,campusName:campus.name}
    }
    if (kind==='threshold') return campus.threshold
    if (kind==='global') {
      if (person.role==='business') return []
      const items=await tx.get(db.collection('globalCases'))
      return items.docs.map(d=>d.data()).filter(i=>i.campus!==person.campus)
    }
    const stamp=withStamp ? (await tx.get(db.collection('campusSignals').doc(person.campus))).get('at') : null
    const snaps=await tx.get(db.collection('ideas').where('campus','==',person.campus))
    const rows=await Promise.all(snaps.docs.filter(d=>canRead(d.data(),person)).map(d=>listRow(tx,d)))
    const items=visible(rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),person)
    return withStamp?{json:items,campusStamp:stamp}:items
  },{readOnly:true})
}
export async function mutate(db,uid,cmd,requestId) {
  const files=cmd.type==='create'?bytesFor(cmd.idea.materials):[]
  const now=new Date().toISOString(), ideas=db.collection('ideas')
  await db.runTransaction(async tx=>{
    const p=await member(tx,db,uid)
    const campusRef=db.collection('campuses').doc(p.campus)
    const campus=(await tx.get(campusRef)).data()
    if (!campus) deny()
    const receipt=db.collection('receipts').doc(digest(uid+'|'+requestId)), stamp=digest(JSON.stringify(cmd))
    const done=(await tx.get(receipt)).data()
    if (done) {if (done.stamp!==stamp) throw new RequestError(409,'Нужен новый номер операции.');return}
    if (cmd.type==='act') {
      const ref=ideas.doc(cmd.id),snap=await tx.get(ref)
      if (!snap.exists || !canRead(snap.data(),p)) missing()
      const row=await hydrate(tx,snap)
      let updated
      try {updated=transition(row,p,cmd.action)} catch(e) {throw new RequestError(409,e.message)}
      if (updated!==row) {
        if(row.publicListing){
          const published=db.collection('publicIdeas').doc(row.id)
          if(!updated.published || updated.status==='declined' || updated.status!==row.status || cmd.action.type==='edit'){
            tx.delete(published)
            delete updated.publicListing
          }else if(updated.supporters.length!==row.supporters.length || !!updated.queued!==!!row.queued){
            tx.update(published,{votes:updated.supporters.length,queued:!!updated.queued})
          }
        }
        persist(tx,ref,updated,row)
      }
      if (updated.status==='scaled') {
        tx.set(db.collection('globalCases').doc(row.id),{...summary(updated),campusName:campus.name})
        tx.set(db.doc('globalSignals/current'),{at:FieldValue.serverTimestamp()})
      }
    } else if (cmd.type==='threshold') {
      throw new RequestError(409,'Настройка порога больше не используется.')
    } else {
      let proposal,sourceId,id
      if (cmd.type==='adopt') {
        if (p.role!=='admin') deny()
        const source=(await tx.get(db.collection('globalCases').doc(cmd.source))).data()
        if (!source || source.campus===p.campus) missing()
        sourceId=source.id
        id=digest(p.campus+'|'+sourceId)
        proposal={title:source.title,category:source.category,benefit:source.benefit,description:source.description,location:''}
      } else {
        if (p.role!=='student') deny()
        const {materials,participate,id:clientId,...fields}=cmd.idea
        proposal=fields
        id=clientId
      }
      const ref=ideas.doc(id),existing=await tx.get(ref)
      if (existing.exists) {
        if (cmd.type==='create' && existing.data().authorId===uid && existing.data().campus===p.campus) return
        throw new RequestError(409,'Эта запись уже существует.')
      }
      const next=(campus.lastNumber || 0)+1
      const materials=files.map(({name,mime,bytes},i)=>{
        const attachment=ref.collection('files').doc(String(i))
        const count=Math.ceil(bytes.length/196608)
        tx.create(attachment,{name,mime,count})
        for (let n=0;n<count;n++) tx.create(attachment.collection('chunks').doc(String(n)),{bytes:bytes.subarray(n*196608,(n+1)*196608)})
        return {name,image:mime.startsWith('image/'),url:'/api/material/'+id+'/'+i}
      })
      const row={...proposal,sourceId,id,number:String(next).padStart(3,'0'),campus:p.campus,threshold:campus.threshold,queued:false,
        published:!sourceId,publishedAt:sourceId?undefined:now,status:sourceId?'submitted':'review',createdAt:now,author:p.name,authorId:uid,materials,supporters:[],members:cmd.idea?.participate?[uid]:[],
        solutions:[{id:randomUUID(),kind:'author',author:p.name,authorId:uid,description:proposal.description,createdAt:now}],
        history:[{status:sourceId?'submitted':'review',at:now,actor:p.name,actorId:uid,note:sourceId?'Практика Global предложена кампусу.':'Предложена самостоятельная идея.'}]}
      persist(tx,ref,row)
      tx.update(campusRef,{lastNumber:next})
    }
    tx.create(receipt,{stamp,at:now,campus:p.campus})
    tx.set(db.collection('campusSignals').doc(p.campus),{at:FieldValue.serverTimestamp()})
  })
}
export function download(db,uid,id,index,withStamp=false) {
  return db.runTransaction(async tx=>{
    const p=await member(tx,db,uid),ref=db.collection('ideas').doc(id)
    const row=(await tx.get(ref)).data()
    if (!row || p.role==='business' || !canRead(row,p)) missing()
    const fileRef=ref.collection('files').doc(index),metadata=(await tx.get(fileRef)).data()
    if (!metadata) missing()
    const chunks=await tx.getAll(...Array.from({length:metadata.count},(_,n)=>fileRef.collection('chunks').doc(String(n))))
    const file={...metadata,bytes:Buffer.concat(chunks.map(s=>s.data().bytes))}
    if (!withStamp) return file
    return {file,campusStamp:(await tx.get(db.collection('campusSignals').doc(p.campus))).get('at')}
  },{readOnly:true})
}
