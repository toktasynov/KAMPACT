import {t as tr} from '../language'
import { useEffect,useState,type FormEvent } from 'react'
import { initializeApp,deleteApp } from 'firebase/app'
import { createUserWithEmailAndPassword,initializeAuth,inMemoryPersistence,connectAuthEmulator,signInWithEmailAndPassword,updatePassword } from 'firebase/auth'
import { getFirestore,connectFirestoreEmulator,getDoc,runTransaction,onSnapshot,setDoc,doc,serverTimestamp,terminate } from 'firebase/firestore'
import {requestMailbox,openMailbox,registrationTicket} from './mailbox'
import {verification} from './mail'
import { database,firebase } from './firebase'
import { t } from '../language'
import {enrollmentPolicy,type EnrollmentPolicy} from './enrollmentPolicy'
function mailRequestError(e:unknown){
 const cause=e instanceof Error ? e.message : ''
 const code=(e as {code?:string})?.code
 if(cause==='not-allowed')return 'Этот адрес отсутствует в списке тестировщиков. Проверьте написание и +метку. Для добавления тестового ящика обратитесь к организатору: kampact.project@gmail.com. Личные адреса пока не принимаются.'
 if(cause==='cooldown')return 'Письмо уже запрашивали. Проверьте входящие и спам. Следующий запрос доступен через пять минут после предыдущего.'
 if(cause==='daily-limit')return 'Для этого адреса исчерпан дневной лимит писем. Проверьте почту или повторите после 00:00 UTC.'
 if(cause==='timeout')return 'Обработчик писем не ответил вовремя. Проверьте почту, затем попросите организатора проверить Start-KAMPACT.cmd.'
 if(code==='unavailable' || code==='auth/network-request-failed')return 'Проверьте соединение с сервером.'
 if(code==='permission-denied')return 'Сервер отклонил запрос отправки. Обновите страницу и проверьте время на устройстве.'
 return 'Firebase не подтвердил отправку. Если вы уже задали пароль, выберите «Ко входу». В остальных случаях сообщите организатору время запроса.'
}
export function Registration({done}:{done:(sent:boolean|'verified')=>void}) {
 const [policy,setPolicy]=useState<EnrollmentPolicy|null>(null)
 useEffect(()=>{let active=true;void enrollmentPolicy().then(value=>{if(active)setPolicy(value)}).catch(()=>{if(active)setError('Не удалось связаться с сервером.')});return ()=>{active=false}},[])
 const [visible,setVisible]=useState(false)
 const invited=policy?.mode==='invitation'
 const [ticket,setTicket]=useState(registrationTicket)
 const [profile,setProfile]=useState(Boolean(ticket))
 useEffect(()=>{
   const accept=()=>{if(location.hash.startsWith('#auth/register?ticket=')){const next=registrationTicket();setTicket(next);setProfile(Boolean(next));setError('');setNotice('')}}
   window.addEventListener('hashchange',accept);return ()=>window.removeEventListener('hashchange',accept)
 },[])
 const [notice,setNotice]=useState('')
 const mailbox=policy?.mode==='mailbox' || policy?.mode==='testers'
 const firstStep=mailbox && !profile
 async function inboxDigest(email:string){
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email))
   return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 }
 const [error,setError]=useState(''),[busy,setBusy]=useState(false)
 async function enroll(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(busy || !policy)return
   const f=new FormData(e.currentTarget),field=(k:string)=>String(f.get(k)||'').trim()
   const email=field('email').toLowerCase(),password=String(f.get('password')),code=field('invite')
   if(policy.mode==='mailbox' && await inboxDigest(email)!==policy.inboxDigest){setError('Этот адрес не участвует в закрытой проверке.');return}
   if(firstStep){
     setBusy(true);setError('');setNotice('')
     try{
       await requestMailbox((await database()).db,await inboxDigest(email),policy.mode==='testers')
       setNotice('Откройте письмо Firebase, подтвердите почту и нажмите «Продолжить», чтобы задать пароль.')
     }catch(e){setError(mailRequestError(e))}
     finally{setBusy(false)}
     return
   }
   const firstName=field('name'),lastName=field('lastName')
   if(![firstName,lastName].every(n=>n.length<=50 && /^[\p{L}]+(?:[ ’'-][\p{L}]+)*$/u.test(n))){setError('Введите имя и фамилию буквами.');return}
   if(invited && !/^KP-(?:[2-9A-HJ-NP-Z]{4}-){2}[2-9A-HJ-NP-Z]{4}$/.test(code)){setError('Формат кода: KP-XXXX-XXXX-XXXX.');return}
   if(password!==f.get('confirm') || password===code){setError('Проверьте новый пароль и его подтверждение.');return}
   setBusy(true);setError('')
   try {
     const host=await firebase(),app=initializeApp(host.app.options,crypto.randomUUID()),auth=initializeAuth(app,{persistence:inMemoryPersistence}),db=getFirestore(app)
     try {
       if(host.emulator){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080)}
       async function finish(send:()=>Promise<void>) {
         try {await send()} catch {done(false);return}
         done(true)
       }
       if(policy.mode!=='invitation'){
         const campus=policy.openCampus ?? field('campus')
         const university=field('university')
         if(!Object.prototype.hasOwnProperty.call(policy.campuses,campus) || (policy.openCampus && (!university || university.length>140)))throw Error()
         let account
         if(mailbox){
           account=await openMailbox(auth,db,email,password,ticket)
           if(!account.user.emailVerified)throw Error('unverified')
           const {claims}=await account.user.getIdTokenResult()
           if(claims.testRegistration!==true || claims.invitedEmail!==email)throw Error()
         }else try{account=await createUserWithEmailAndPassword(auth,email,password)}
         catch(e){if((e as {code?:string}).code!=='auth/email-already-in-use')throw e;account=await signInWithEmailAndPassword(auth,email,password)}
         const ref=doc(db,'studentApplications',account.user.uid)
         await runTransaction(db,async tx=>{
           if(!(await tx.get(ref)).exists())tx.set(ref,{name:firstName,lastName,campus,...(policy.openCampus ? {university} : {}),version:policy.termsVersion,at:serverTimestamp()})
         })
         if(mailbox && ticket){
           await updatePassword(account.user,password)
           sessionStorage.removeItem('kampact.verify.ticket')
         }
         if(account.user.emailVerified)done('verified')
         else await finish(()=>verification(account.user,auth))
         return
       }
       const {user}=await signInWithEmailAndPassword(auth,email,code)
       const {claims}=await user.getIdTokenResult()
       if(claims.enrollment!=='demo-v2'||claims.campus!==field('campus')) throw Error()
       const ref=doc(db,'enrollmentRequests',user.uid)
       const previous=await getDoc(ref)
       if(previous.exists() && previous.get('state')==='denied')throw Error('used')
       if(!previous.exists()){
         const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))
         const proof=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
         await setDoc(ref,{proof,firstName,lastName,campus:field('campus'),state:'pending'})
       }
       // A reconnect may find the original request already accepted. Its consent is immutable.
       await new Promise<void>((resolve,reject)=>{
         const timer=setTimeout(()=>{stop();reject(Error('timeout'))},45000)
         const stop=onSnapshot(ref,snap=>{const state=snap.get('state')
           if(state==='pending')return
           clearTimeout(timer);stop()
           if(state==='accepted')resolve();else reject(Error('invalid'))
         },err=>{clearTimeout(timer);reject(err)})
       })
       await updatePassword(user,password)
       await finish(()=>verification(user,auth))
     }finally{await terminate(db);await deleteApp(app)}
   }catch(e){const code=(e as {code?:string}).code
     setError(e instanceof Error && e.message==='expired'?'Ссылка завершения регистрации истекла или недоступна. Нажмите «Получить письмо» и откройте самое новое письмо.':mailbox && (code==='auth/invalid-credential' || code==='auth/wrong-password')?'Проверьте точный адрес из письма, включая +метку. Если вы уже создавали пароль, используйте «Ко входу» или «Забыли пароль?».':e instanceof Error && e.message==='unverified'?'Откройте ссылку в письме, затем обновите доступ.':code==='auth/too-many-requests'?'Слишком много попыток. Попробуйте позже.':code==='auth/network-request-failed'?'Проверьте соединение с сервером.':code==='auth/unauthorized-continue-uri'?'Не удалось отправить письмо. Обратитесь к оператору.':e instanceof Error && e.message==='timeout'?'Обработчик недоступен. Повторите позже.':!invited?'Не удалось подать заявку. Проверьте данные или попробуйте войти.':'Код недействителен, истёк или уже использован. Проверьте адрес и код приглашения.')}
   finally{setBusy(false)}
 }
 if(!policy && error)return <p role="alert">{tr(error)}</p>
 if(!policy)return <p role="status">{tr('Подключение…')}</p>
 if(firstStep)return <form className="admin-form" onSubmit={enroll}>
   <p>{tr('Регистрация открыта для участников закрытого теста. Введите тестовый адрес, добавленный организатором, целиком, включая +метку, если она есть. На него придёт письмо для подтверждения.')}</p>
   <label>{tr('Электронная почта')}<input required name="email" type="email" autoComplete="email"/></label>
   {notice && <p role="status">{tr(notice)}</p>}{error && <p role="alert">{t(error)}</p>}
   <button className="action-dark" disabled={busy}>{tr('Получить письмо')}</button>
   <button type="button" className="text-action" onClick={()=>{setProfile(true);setError('')}}>{tr('Пароль уже задан. Заполнить профиль')}</button>
 </form>
 return <form className="admin-form" onSubmit={enroll}><p>{invited ? tr("Закрытая демонстрация. Введите вымышленные имя и фамилию и тестовый адрес из приглашения. Данные хранятся в Варшаве."):mailbox?tr("Введите вымышленные имя и фамилию, согласованный адрес и пароль. Университет проверит принадлежность отдельно."):policy.openCampus ? tr('После подтверждения почты войдите в открытый кампус. Университет указывается для профиля.') : tr("Подтвердите почту по ссылке из письма. Университет отдельно проверит вашу принадлежность к кампусу.")}</p>
 <label>{tr("Имя")}<input name="name" required maxLength={50} autoComplete="off"/></label>
 <label>{tr('Фамилия')}<input name="lastName" required maxLength={50} autoComplete="off"/></label>
 <label>{tr("Электронная почта")}<input required name="email" type="email" autoComplete="off"/></label>
 {invited && <label>{tr("Код приглашения")}<input required type="password" name="invite" autoComplete="off"/></label>}
 <label>{tr("Университет")}{policy.mode!=='invitation' && policy.openCampus ? <input name="university" maxLength={140} required/> : <select aria-label={tr("Университет")} name="campus" required>{policy.mode!=='invitation'?Object.entries(policy.campuses).map(([id,name])=><option value={id} key={id}>{name}</option>):<option value="demo-defense">{tr("Демонстрационный кампус")}</option>}</select>}</label>
 <label>{tr("Пароль")}<input name="password" minLength={8} required type={visible?"text":"password"} autoComplete="new-password"/></label>
 <label>{tr("Подтверждение пароля")}<input name="confirm" minLength={8} required type={visible?"text":"password"} autoComplete="new-password"/></label>
 <button type="button" className="text-action" onClick={()=>setVisible(!visible)} aria-pressed={visible}>{tr(visible?'Скрыть пароли':'Показать пароли')}</button>
 <label className="consent"><input type="checkbox" required/>{policy.mode==='students'?<a href={policy.termsPath} target="_blank" rel="noreferrer">{tr('Принимаю условия обработки данных')}</a>:tr("Согласен на обработку вымышленных имени и фамилии, тестового адреса и выбранного кампуса для предоставления доступа.")}</label>
 {mailbox && profile && <button type="button" className="text-action" onClick={()=>{sessionStorage.removeItem('kampact.verify.ticket');setTicket(null);setProfile(false);setError('');setNotice('')}}>{tr('Получить письмо')}</button>}
 {error && <p role="alert">{t(error)}</p>}<button className="action-dark" disabled={busy}>{tr("Создать аккаунт")}</button></form>
}
