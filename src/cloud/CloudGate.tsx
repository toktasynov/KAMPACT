import { Wordmark } from '../components/Wordmark'
import {t as tr} from '../language'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth'
import {verification, retryAt, mailSettings} from './mail'
import { Registration } from './Registration'
import { language,LanguageMenu,t } from '../language'
import { firebase, request } from './firebase'
import { campusNames, type Person } from '../initiativeWorkflow'

function message(e:unknown) {
  const code=(e as {code?:string})?.code
  if (!code) return e instanceof Error?e.message:'Сервис временно недоступен.'
  return ({'auth/invalid-credential':'Проверьте почту и пароль.','auth/weak-password':'Используйте более длинный пароль.',
    'auth/email-already-in-use':'Для этого адреса уже есть аккаунт.','auth/too-many-requests':'Слишком много попыток. Попробуйте позже.',
    'auth/network-request-failed':'Проверьте соединение с сервером.','auth/invalid-email':'Проверьте адрес почты.'} as Record<string,string>)[code] || 'Не удалось выполнить запрос. Проверьте данные и повторите.'
}
export default function CloudGate({children,guest}:{guest:(open:(mode:'register'|'login')=>void)=>ReactNode;children:(p:Person,exit:()=>void)=>ReactNode}) {
  const readMode=()=>location.hash.match(/^#auth\/(login|register|reset)(?:\?|$)/)?.[1] as 'login'|'register'|'reset'|undefined
  const [authPage,show]=useState(readMode)
  function open(mode:'login'|'register'|'reset'){
    if(!readMode() && !sessionStorage.getItem('kampact.return'))sessionStorage.setItem('kampact.return',location.hash || '#demo')
    location.hash='auth/'+mode;setNotice('');setError('')
  }
  useEffect(()=>{const sync=()=>show(readMode());window.addEventListener('hashchange',sync);return ()=>window.removeEventListener('hashchange',sync)},[])
  const [user,setUser]=useState<User|null>(null),[person,setPerson]=useState<Person|null>(null)
  const [clock,setClock]=useState(Date.now)
  const until=user && !user.emailVerified ? retryAt(user.uid) : 0
  useEffect(()=>{
    if(until<=Date.now())return
    const timer=window.setInterval(()=>{setClock(Date.now());if(Date.now()>=until)clearInterval(timer)},500)
    return ()=>clearInterval(timer)
  },[until])
  const mode=authPage || 'login'
  const [ready,setReady]=useState(false)
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[version,reload]=useState(0)
  useEffect(()=>{
    let live=true,stop:(()=>void)|undefined,seq=0
    void firebase().then(({auth})=>{
      if (!live) return

      stop=onAuthStateChanged(auth,async account=>{
        const n=++seq
        setUser(account);setPerson(null);setError('')
        try {
          if (account) {
            await account.reload()
            if (account.emailVerified) {
              await account.getIdToken(true)
              const data=await (await request('/api/session')).json()
              if (live && n===seq) {campusNames[data.campus]=data.campusName;setPerson(data)
                if(readMode()){const dest=sessionStorage.getItem('kampact.return');sessionStorage.removeItem('kampact.return');location.replace(/^#demo(?:$|\/)/.test(dest||'')?dest!:'#demo')}
              }
            }
          }
        } catch(e){if(live && n===seq)setError(message(e))}
        finally {if(live && n===seq)setReady(true)}
      })
    }).catch(e=>{if(live){setError(message(e));setReady(true)}})
    const check=()=>reload(n=>n+1)
    window.addEventListener('kampact:access',check)
    return ()=>{live=false;stop?.();window.removeEventListener('kampact:access',check)}
  },[version])
  async function exit() {
    try {if(user) for(const key of Object.keys(sessionStorage)) {
      if(key==='kampact.draft.'+user.uid || key.startsWith('kampact.draft.'+user.uid+'.')) sessionStorage.removeItem(key)
    }
    await signOut((await firebase()).auth);setNotice('');sessionStorage.removeItem('kampact.return');location.hash=''} catch(e){setError(message(e))}
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(busy)return
    const form=new FormData(event.currentTarget),email=String(form.get('email')).trim(),password=String(form.get('password') || '')
    setBusy(true);setError('');setNotice('')
    try {
      const {auth}=await firebase()
      if(mode==='reset'){auth.languageCode=language();await sendPasswordResetEmail(auth,email,mailSettings);setNotice('Если аккаунт зарегистрирован, на почту придёт ссылка для смены пароля.')}
      else await signInWithEmailAndPassword(auth,email,password)
    } catch(e){setError(message(e))}finally{setBusy(false)}
  }
  if(person && user) return <>{children(person,exit)}</>
  if(!authPage)return <>{user && error && <p role="alert" className="panel">{tr(error)} <button onClick={()=>open('login')}>{tr('Доступ в кампус')}</button></p>}{guest(open)}</>
  return <main className="gallery auth-shell"><div className="auth-top"><a className="return-link" href="#demo" onClick={()=>sessionStorage.removeItem('kampact.return')}>{tr("К обзору кампуса")}</a><LanguageMenu/></div><header className="gallery-heading"><div><Wordmark/><h1>{!ready?tr("Подключение…"):user?tr("Доступ в кампус"):mode==='reset'?tr("Восстановление пароля"):mode==='register'?tr("Регистрация"):tr("Вход в кампус")}</h1></div></header>
    {ready && <section className="panel" style={{maxWidth:'32rem'}}>{user?<><p>{user.email}</p><p>{user.emailVerified?tr("Почта подтверждена. Если кабинет не открылся, нажмите «Обновить доступ»."):tr("Откройте ссылку в письме, затем обновите доступ.")}</p>
      <button className="action-dark" onClick={()=>reload(n=>n+1)}>{tr("Обновить доступ")}</button> {!user.emailVerified && <button className="text-action" disabled={clock<until || busy} onClick={async()=>{setBusy(true);try{await verification(user,(await firebase()).auth);setNotice('Письмо отправлено.')}catch(e){setError(message(e))}finally{setBusy(false);setClock(Date.now())}}}>{tr("Отправить письмо снова")}{clock<until && " · "+Math.ceil((until-clock)/1000)}</button>} <button className="text-action" onClick={exit}>{tr("Выйти")}</button></>:
    <>{mode==='register'?<Registration done={sent=>{open('login');setNotice(sent==='verified'?'Почта подтверждена. Войдите, чтобы проверить доступ.':sent?'Ссылка для подтверждения отправлена.':'Аккаунт создан. Войдите с новым паролем и запросите письмо повторно.')}}/>:<form key={mode} className="admin-form" onSubmit={submit}><label>{tr("Электронная почта")}<input name="email" type="email" autoComplete="email" required/></label>
      {mode!=='reset' && <label>{tr("Пароль")}<input name="password" type="password" minLength={1} autoComplete="current-password" required/></label>}
      <button disabled={busy} className="action-dark">{mode==='reset'?tr("Отправить ссылку"):tr("Войти")}</button></form>}
      {(['login','register','reset'] as const).filter(m=>m!==mode).map(m=><button key={m} className="text-action" onClick={()=>{open(m)}}>{tr({login:'Ко входу',register:'Создать аккаунт',reset:'Забыли пароль?'}[m])}</button>)}</>}</section>}
    {error && <p role="alert">{t(error)}</p>}{notice && <p role="status">{t(notice)}</p>}</main>
}
