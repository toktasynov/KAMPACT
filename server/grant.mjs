import { FieldValue } from 'firebase-admin/firestore'
import { z } from 'zod'
import { connect } from './config.mjs'
const args=z.tuple([z.email(),z.string().regex(/^[a-z][a-z0-9-]{0,60}$/),z.enum(['student','admin','business']),z.string().trim().min(1).max(120),z.string().trim().min(1).max(140),z.coerce.number().int().min(1).max(10000)])
const parsed=args.safeParse(process.argv.slice(2))
if (!parsed.success) throw Error('Параметры: email campus-id student|admin|business "Имя" "Университет" начальный-порог')
const [email,campus,role,name,campusName,threshold]=parsed.data
const {auth,db,config}=connect(),user=await auth.getUserByEmail(email)
if (!user.emailVerified || user.disabled) throw Error('Требуется активный аккаунт с подтверждённой почтой.')
await db.runTransaction(async tx=>{
  const ref=db.collection('campuses').doc(campus), campusDoc=await tx.get(ref)
  const membership=db.collection('memberships').doc(user.uid), existing=(await tx.get(membership)).data()
  if (existing && (existing.campus!==campus || existing.role!==role)) throw Error('У аккаунта уже есть другое членство. Проверьте его отдельно.')
  if (!campusDoc.exists) tx.create(ref,{name:campusName,threshold,lastNumber:0})
  else if (campusDoc.data().name!==campusName) throw Error('Название не совпадает с зарегистрированным кампусом.')
  tx.set(membership,{campus,role,name,active:true})
  tx.set(db.collection('campusSignals').doc(campus),{at:FieldValue.serverTimestamp()})
})
console.log('Членство подтверждено:',config.projectId,campus,role,user.uid)
await db.terminate()
