import { z } from 'zod'
import { personal, personalInput } from './personal.mjs'
import { commandSchema, RequestError } from './input.mjs'
import { query, mutate, download } from './store.mjs'

export async function operation(db,uid,method,path,input,withStamp=false) {
  if(method==='GET') {
    if(path==='/api/personal') return {json:await personal(db,uid)}
    const file=/^\/api\/material\/([a-zA-Z0-9_-]{1,128})\/([0-2])$/.exec(path)
    if(file) {
      const result=await download(db,uid,file[1],file[2],withStamp)
      return withStamp?result:{file:result}
    }
    const route=/^\/api\/(session|list|threshold|global)$/.exec(path)
    if(route?.[1]==='list' && withStamp) return query(db,uid,'list',true)
    if(route) return {json:await query(db,uid,route[1])}
  }
  if(method==='POST' && path==='/api/personal') {
    const parsed=personalInput.safeParse(input)
    if(!parsed.success) throw new RequestError(400,'Проверьте данные личного кабинета.')
    return {json:await personal(db,uid,parsed.data)}
  }
  if(method==='POST' && path==='/api/commands') {
    const parsed=z.strictObject({requestId:z.uuid(),command:commandSchema}).safeParse(input)
    if(!parsed.success) throw new RequestError(400,'Проверьте поля и формат операции.')
    await mutate(db,uid,parsed.data.command,parsed.data.requestId)
    return withStamp?query(db,uid,'list',true):{json:await query(db,uid,'list')}
  }
  throw new RequestError(404,'Адрес недоступен.')
}
