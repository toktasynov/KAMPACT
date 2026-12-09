import test from 'node:test'
import assert from 'node:assert/strict'
import { configuration } from '../server/config.mjs'
import { commandSchema, bytesFor } from '../server/input.mjs'

test('network mode requires an explicit provider and isolates the demo emulator',()=>{
  assert.throws(()=>configuration({}))
  assert.throws(()=>configuration({KAMPACT_EMULATOR:'1',KAMPACT_PROJECT:'actual-campus'}))
  assert.throws(()=>configuration({KAMPACT_EMULATOR:'1',FIRESTORE_EMULATOR_HOST:'remote:8080'}))
  const env={KAMPACT_EMULATOR:'1'}
  assert.equal(configuration(env).projectId,'demo-kampact')
  assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099')
})
test('server accepts explicit vote intent and rejects client authority and undeclared fields',()=>{
  const act=action=>commandSchema.safeParse({type:'act',id:'abc',action}).success
  assert.equal(act({type:'support',active:true}),true)
  assert.equal(act({type:'support'}),false)
  assert.equal(act({type:'support',active:true,role:'admin'}),false)
  assert.equal(act({type:'suggest',kind:'author',description:'Текст',id:'x'}),false)
  assert.equal(commandSchema.safeParse({type:'reset'}).success,false)
  const idea={id:'proposal',title:'Идея',category:'Кампус',description:'Описание',benefit:'Польза',location:'',materials:[],participate:false}
  assert.equal(commandSchema.safeParse({type:'create',idea}).success,true)
  assert.equal(commandSchema.safeParse({type:'create',idea:{...idea,published:true}}).success,false)
})
test('attachment bytes must match the allowed file signature and combined size limit',()=>{
  const make=bytes=>({name:'plan.pdf',url:'data:application/pdf;base64,'+bytes.toString('base64')})
  assert.equal(bytesFor([make(Buffer.from('%PDF-1.4'))])[0].mime,'application/pdf')
  assert.throws(()=>bytesFor([make(Buffer.from('invalid'))]))
  const large=make(Buffer.concat([Buffer.from('%PDF-'),Buffer.alloc(530000)]))
  assert.throws(()=>bytesFor([large,large]))
})
