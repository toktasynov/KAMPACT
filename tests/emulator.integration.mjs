import {cleanupFixture} from './cleanup-fixture.mjs'
// Integration fixture. All hosts and project IDs are fixed to the loopback emulators.
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
async function localFetch(url,options={}) {
  try { return await fetch(url,{...options,headers:{...options.headers,Connection:'close'}}) }
  catch (error) {throw Error('Нет ответа от '+url,{cause:error})}
}
const api='http://127.0.0.1:4782/api',auth='http://127.0.0.1:9099',project='demo-kampact'
const run=randomUUID().slice(0,8),campus='qa-'+run
const identity=async(method,body)=>{
  const res=await localFetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:'+method+'?key=demo-kampact-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const json=await res.json()
  assert.equal(res.status,200,JSON.stringify(json.error))
  return json
}
const send=(token,path,body)=>localFetch(api+'/'+path,{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
async function code(email,mode){
  const data=await (await localFetch(auth+'/emulator/v1/projects/'+project+'/oobCodes')).json()
  const item=data.oobCodes.find(x=>x.email===email && x.requestType===mode)
  assert.ok(item,'Ссылка из почтового ящика эмулятора: '+mode)
  return item.oobCode
}
async function account(role,other=false) {
  const email=randomUUID()+'@example.test',password=randomUUID()+'!'
  const newUser=await identity('signUp',{email,password,returnSecureToken:true})
  assert.equal((await send(newUser.idToken,'session')).status,403)
  await identity('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:newUser.idToken})
  await identity('update',{oobCode:await code(email,'VERIFY_EMAIL')})
  const {localId,idToken}=await identity('signInWithPassword',{email,password,returnSecureToken:true})
  assert.equal((await send(idToken,'session')).status,403)
  execFileSync(process.execPath,['server/grant.mjs',email,other?campus+'-b':campus,role,'Проверка '+role,other?'Тестовый кампус Б':'Тестовый кампус А','1'],{env:{...process.env,KAMPACT_EMULATOR:'1',KAMPACT_PROJECT:project},stdio:'pipe'})
  const session=await send(idToken,'session')
  assert.equal(session.status,200,await session.text())
  return {token:idToken,uid:localId,password,email}
}
test('Firebase emulators: accounts, recovery, membership, campus isolation, votes, resources, pilot, Global and private files',async(t)=>{
  t.after(()=>cleanupFixture(campus))
  const config=await (await localFetch(api+'/config')).json()
  assert.equal(config.projectId,project);assert.equal(config.emulator,true)
  assert.equal((await localFetch(api+'/list')).status,401)
  const [author,peer,admin,business,outsider]=await Promise.all([account('student'),account('student'),account('admin'),account('business'),account('admin',true)])
  const initial=await (await send(author.token,'personal')).json()
  assert.equal(initial.version,0)
  const draftFile=Buffer.concat([Buffer.from('%PDF-1.4'),Buffer.alloc(210000)])
  const privateDraft={id:randomUUID(),at:new Date().toISOString(),fields:{title:'Черновик'},materials:[{name:'draft.pdf',image:false,url:'data:application/pdf;base64,'+draftFile.toString('base64')}]}
  const preferences={...initial.data,saved:['one'],theme:'dark',drafts:[privateDraft]}
  assert.equal((await send(author.token,'personal',{version:0,data:preferences})).status,200)
  assert.equal((await send(author.token,'personal',{version:0,data:initial.data})).status,409)
  assert.deepEqual((await (await send(author.token,'personal')).json()).data,preferences)
  assert.deepEqual((await (await send(peer.token,'personal')).json()).data.saved,[])
  assert.equal((await send(business.token,'personal')).status,403)
  const id=randomUUID(),file=Buffer.from('%PDF-1.4\n'+run)
  const idea={id,title:'Приёмочная проверка '+run,category:'Кампус',description:'Предложение студента',benefit:'Совместный пилот',location:'',materials:[{name:'план.pdf',url:'data:application/pdf;base64,'+file.toString('base64'),image:false}],participate:true}
  const command=async(who,cmd,status=200,requestId=randomUUID())=>{
    const res=await send(who.token,'commands',{requestId,command:cmd}),result=await res.json()
    assert.equal(res.status,status,JSON.stringify(result.error));return result
  }
  const act=(who,action,status)=>command(who,{type:'act',id,action},status)
  const rows=async(who,path='list')=>(await send(who.token,path)).json()
  const saved=(await command(author,{type:'create',idea}))[0]
  assert.equal(saved.authorId,author.uid);assert.equal(saved.published,true)
  assert.equal((await rows(peer))[0].id,id)
  assert.equal((await send(peer.token,'material/'+id+'/0')).status,200)
  assert.equal((await send(outsider.token,'material/'+id+'/0')).status,404)
  assert.deepEqual(Buffer.from(await (await send(author.token,'material/'+id+'/0')).arrayBuffer()),file)
  const privateDrafts=(await rows(peer,'personal')).data.drafts
  assert.ok(!privateDrafts.some(d=>d.id===privateDraft.id))
  await act(admin,{type:'assign',owner:'Координатор',due:'2026-12-10'})
  assert.equal((await rows(outsider)).length,0)
  assert.equal((await rows(business)).length,0)
  assert.equal((await send(peer.token,'material/'+id+'/0')).status,200)
  await Promise.all([act(peer,{type:'support',active:true}),act(peer,{type:'support',active:true})])
  const voted=(await rows(author))[0]
  assert.deepEqual(voted.supporters,[peer.uid])
  assert.equal(voted.history.filter(h=>h.stage==='Поддержка сообщества').length,1)
  assert.equal(voted.queued,true)
  await act(peer,{type:'suggest',kind:'addition',description:'Проверить ресурсы',id:randomUUID()})
  await act(admin,{type:'seek',need:'Оборудование'})
  const offerId=randomUUID()
  await act(business,{type:'offer',id:offerId,kind:'Ресурсы',description:'Материалы'})
  await act(admin,{type:'answer',id:offerId,accept:true})
  assert.equal((await send(business.token,'material/'+id+'/0')).status,404)
  const pilot={owner:'Координатор',metric:'Участники',unit:'человек',baseline:0,target:2,solutionId:saved.solutions[0].id,budget:'0',resources:'Аудитория',dueDate:'2026-12-10',observation:''}
  const approval={type:'act',id,action:{type:'approve',pilot}},receipt=randomUUID()
  await command(admin,approval,200,receipt)
  await command(admin,approval,200,receipt)
  assert.equal((await rows(author))[0].history.filter(e=>e.stage==='Согласование').length,1)
  await act(admin,{type:'measure',result:2,observation:'Тестовое измерение'})
  await act(admin,{type:'decide',decision:'implement',note:'Пилот завершён'})
  assert.equal((await rows(outsider,'global')).some(i=>i.id===id),false)
  await act(admin,{type:'scale',note:'Доступно другим кампусам'})
  const shared=(await rows(outsider,'global')).find(i=>i.id===id)
  assert.ok(shared);assert.equal(shared.authorId,undefined)
  assert.equal((await rows(business))[0].history.length,0)
  assert.match((await rows(business))[0].participationResult,/2 человек/)
  await command(outsider,{type:'adopt',source:id})
  assert.equal((await rows(outsider))[0].sourceId,id)
  const rulesUrl='http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents/'
  for (const [path,status] of [['memberships/'+peer.uid,403],['ideas/'+id,403],['campusSignals/'+campus,200],['campusSignals/'+campus+'-b',403]]) {
    assert.equal((await localFetch(rulesUrl+path,{headers:{Authorization:'Bearer '+peer.token}})).status,status,path)
  }
  await identity('sendOobCode',{requestType:'PASSWORD_RESET',email:peer.email})
  const password=randomUUID()+'!'
  await identity('resetPassword',{oobCode:await code(peer.email,'PASSWORD_RESET'),newPassword:password})
  const again=await identity('signInWithPassword',{email:peer.email,password,returnSecureToken:true})
  assert.equal(again.localId,peer.uid)
  assert.equal((await send(again.idToken,'session')).status,200)
  process.env.KAMPACT_EMULATOR='1'
  const {connect}=await import('../server/config.mjs')
  const {db}=connect()
  try {
    const scope=await (await send(author.token,'session')).json()
    const requestRef=db.collection('campusRequests').doc(randomUUID())
    const tokenClaims=JSON.parse(Buffer.from(author.token.split('.')[1],'base64url').toString())
    await requestRef.set({uid:author.uid,authTime:tokenClaims.auth_time,campus:scope.campus,role:scope.role,
      created:new Date(),state:'done',path:'/api/list',reply:Buffer.from('[]')})
    const entry=requestRef.path
    const readAs=(path,who)=>localFetch(rulesUrl+path,{headers:{Authorization:'Bearer '+who.token}})
    assert.equal((await readAs(entry,author)).status,200)
    for(const other of [peer,business,outsider]) assert.equal((await readAs(entry,other)).status,403)
    const normalUpdate=await localFetch(rulesUrl+'memberships/'+peer.uid+'?updateMask.fieldPaths=role',{
      method:'PATCH',headers:{Authorization:'Bearer '+peer.token,'Content-Type':'application/json'},
      body:JSON.stringify({fields:{role:{stringValue:'student'}}})})
    assert.equal(normalUpdate.status,403)
    await requestRef.update({created:new Date(Date.now()-130000)})
    assert.equal((await readAs(entry,author)).status,403)
    await requestRef.delete()
    await db.collection('memberships').doc(peer.uid).update({active:false})
    assert.equal((await send(again.idToken,'session')).status,403)
    assert.equal((await send(again.idToken,'material/'+id+'/0')).status,403)
  } finally {await db.terminate()}
})
