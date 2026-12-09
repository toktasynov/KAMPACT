import { z } from 'zod'
import { member } from './store.mjs'
import { bytesFor, key, material, RequestError } from './input.mjs'
const strings=z.array(z.string().max(600)).max(16000)
const draft=z.strictObject({id:key,at:z.iso.datetime(),fields:z.record(z.string().max(60),z.string().max(6000)),materials:z.array(material).max(3).optional()})
const data=z.strictObject({saved:strings,read:strings,drafts:z.array(draft).max(200),showCount:z.boolean(),theme:z.enum(['light','dark','system'])})
export const personalInput=z.strictObject({version:z.number().int().nonnegative(),data})
const empty={saved:[],read:[],drafts:[],showCount:true,theme:'light'}
const chunkSize=192*1024
export async function personal(db,uid,input) {
  let bytes
  if (input) {
    for (const draft of input.data.drafts) bytesFor(draft.materials || [])
    bytes=Buffer.from(JSON.stringify(input.data))
    if (bytes.length>6*1024*1024) throw new RequestError(413,'Личное хранилище заполнено. Уменьшите объём черновиков.')
  }
  return db.runTransaction(async tx=>{
    const p=await member(tx,db,uid)
    if (p.role!=='student') throw new RequestError(403,'Личный раздел доступен студенту.')
    const ref=db.collection('memberships').doc(uid).collection('private').doc(p.campus),snap=await tx.get(ref)
    const {version=0,count=0}=snap.data() || {}
    const chunk=i=>ref.collection('chunks').doc(String(i))
    if (!input) {
      if (!count) return {version,data:empty}
      const chunks=await tx.getAll(...Array.from({length:count},(_,i)=>chunk(i)))
      return {version,data:JSON.parse(Buffer.concat(chunks.map(d=>d.data().bytes)).toString())}
    }
    if (input.version!==version) throw new RequestError(409,'Личные данные обновлены в другой сессии.')
    const next=Math.ceil(bytes.length/chunkSize)
    for(let i=0;i<next;i++)tx.set(chunk(i),{bytes:bytes.subarray(i*chunkSize,(i+1)*chunkSize)})
    for(let i=next;i<count;i++)tx.delete(chunk(i))
    tx.set(ref,{version:version+1,count:next})
    tx.set(db.collection('personalSignals').doc(uid),{version:version+1})
    return {version:version+1}
  })
}
