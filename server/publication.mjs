// Operator approves the public text separately from internal campus moderation.
import {createHash} from 'node:crypto'
import {z} from 'zod'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {connect} from './config.mjs'
export const publicCopy=z.object({id:z.string().regex(/^[\w-]{1,128}$/),title:z.string().min(1).max(180),
  category:z.string().min(1).max(80),description:z.string().min(1).max(1600),result:z.string().max(800).optional()}).strict()
export async function publishCopy(db,input){
  const copy=publicCopy.parse(input)
  return db.runTransaction(async tx=>{
    const idea=(await tx.get(db.collection('ideas').doc(copy.id))).data()
    if(!idea?.published || ['submitted','declined'].includes(idea.status))throw Error('Идея закрыта для публикации.')
    if(copy.result && !['scaled','implemented'].includes(idea.status))throw Error('Результат ещё не утверждён.')
    tx.update(db.collection('ideas').doc(copy.id),{publicListing:true})
    tx.set(db.collection('publicIdeas').doc(copy.id),{...copy,publicCampus:['demo-defense','south'].includes(idea.campus)?idea.campus:'',number:idea.number+'-'+createHash('sha256').update(idea.campus).digest('hex').slice(0,8).toUpperCase(),createdAt:idea.createdAt,publishedAt:new Date().toISOString(),votes:idea.voteCount??0,queued:!!idea.queued,status:idea.status})
  })
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const input=JSON.parse(await readFile(process.argv[2],'utf8'))
  const {db}=connect()
  try{await publishCopy(db,input)}finally{await db.terminate()}
}
