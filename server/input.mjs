import { z } from 'zod'
import { isBudget } from '../src/format.ts'
const text = z.string().trim().min(1).max(6000)
const short = z.string().trim().min(1).max(250)
const optional = z.string().trim().max(6000).optional()
const budget = z.string().max(60).refine(v=>!v || isBudget(v)).optional()
export const key = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/)
const number = z.number().finite()
const threshold = z.number().int().min(1).max(10000)
const fields = {title:short,category:short,description:text,benefit:text,location:z.string().trim().max(500),resources:optional,estimate:budget}
const pilot = z.strictObject({owner:short,dueDate:z.union([z.iso.date(),z.literal('')]),budget:budget.unwrap(),metric:z.string().max(1000),
  resources:optional,unit:optional,baseline:number.optional(),target:number.optional(),solutionId:key.optional(),observation:z.literal('').optional().default('')})
const shapes = {
  edit:{fields:z.strictObject(fields)}, support:{active:z.boolean()},join:{active:z.boolean()},publish:{note:text},decline:{note:text},
  suggest:{kind:z.enum(['addition','alternative']).optional(),description:text,id:key},reply:{note:text},evaluate:{response:text},
  target:{value:threshold,note:text},expedite:{note:text},assign:{owner:short,due:z.iso.date()},seek:{need:text},
  offer:{id:key,kind:short,description:text},answer:{id:key,accept:z.boolean()},draft:{pilot},approve:{pilot},
  measure:{observation:text,result:number},decide:{decision:z.enum(['implement','refine','close']),note:text},scale:{note:text}
}
const action = z.discriminatedUnion('type',Object.entries(shapes).map(([type,shape])=>z.strictObject({type:z.literal(type),...shape})))
export const material = z.strictObject({name:z.string().min(1).max(220).regex(/^[^\\/\x00-\x1f\x7f]+$/u),url:z.string().max(1400000),image:z.boolean()})
export const commandSchema = z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('create'),idea:z.strictObject({id:key,...fields,problem:optional,participate:z.boolean(),materials:z.array(material).max(3)})}),
  z.strictObject({type:z.literal('act'),id:key,action}),z.strictObject({type:z.literal('threshold'),value:threshold}),z.strictObject({type:z.literal('adopt'),source:key})
])
export class RequestError extends Error {
  constructor(status,message) {super(message);this.status=status}
}
export function bytesFor(materials) {
  let size=0
  return materials.map(({name,url})=>{
    const match=/^data:(image\/png|image\/jpeg|image\/webp|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url)
    if (!match) throw new RequestError(400,'Недопустимый формат файла.')
    const [,mime,base64]=match, bytes=Buffer.from(base64,'base64')
    size+=bytes.length
    const valid={'image/png':bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a','image/jpeg':bytes.subarray(0,3).toString('hex')==='ffd8ff',
      'image/webp':bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP','application/pdf':bytes.toString('ascii',0,5)==='%PDF-'}[mime]
    if (!valid || bytes.toString('base64')!==base64 || size>1048576) throw new RequestError(400,'Проверьте тип файлов и общий размер до 1 МиБ.')
    return {name,mime,bytes}
  })
}
