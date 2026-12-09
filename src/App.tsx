import { flushSync } from 'react-dom'
import {rememberIdea} from './features/personal/recentIdeas'
import {AboutKampact} from './components/AboutKampact'
import {hasDecisionRecord} from './features/initiatives/impactData'
import { QuickSearch } from './components/QuickSearch'
import { CircleAlert, X } from 'lucide-react'
import { Wordmark } from './components/Wordmark'
import { RoleMark } from './components/RoleArtwork'
import { WorkspaceNavigation } from './components/WorkspaceNavigation'
import {Campus,sampleCampuses} from './features/Campus'
import {t as tr} from './language'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Plus, Search, Home, Layers, Globe, User, Menu, ChevronDown, ChevronRight, Landmark } from 'lucide-react'
import { LanguageMenu } from './language'
import type { Command } from './storage'
import { repository, cloud } from './runtime'
const CloudGate = lazy(()=>import('./cloud/CloudGate'))
import { people, campusNames, type Person } from './initiativeWorkflow'
import { JournalEntry } from './features/journal/JournalEntry'
import { BookOpen, ClipboardList, Eye, Lightbulb, ShieldCheck, Bell, Briefcase } from 'lucide-react'
import { InitiativeDialog } from './features/initiatives/InitiativeDialog'
import { CreateIdea } from './features/initiatives/CreateIdea'
import { IdeaCard } from './features/initiatives/IdeaCard'
import { categories, proposal } from './features/initiatives/ideas'
import type { Initiative, View } from './types'
import { StudentHub, University, Business, Global } from './features/WorkspaceViews'
import { Bookmark, Settings, ListChecks, Handshake, Package, Send, ChartColumn, Award, SlidersHorizontal } from 'lucide-react'
import { Inbox, MyIdeas, SaveButton } from './features/personal/PersonalPages'
import { emptyPersonal, changePersonal, notifications, readPersonal, setMembership, searchIdeas, stages, type PersonalEdit } from './features/personal/personalData'
import { Analytics } from './features/admin/Analytics'
import { Profile } from './features/personal/Profile'
import { SettingsPage } from './features/personal/Settings'
import { WorkQueue } from './features/admin/WorkQueue'
import { setTheme, useTheme, type ThemeChoice } from './theme'
import { Sun, Moon, Monitor } from 'lucide-react'

const defaultFilters={order:'new',search:'',categoryFilter:'Все направления',stage:'',since:''}

const messages = {
  direct:'Внедрение зарегистрировано', clarify:'Запрос уточнения отправлен', pause:'Приём предложений приостановлен', resume:'Приём предложений возобновлён',
  edit:'Изменения сохранены', suggest:'Предложение добавлено', reply:'Ответ опубликован', seek:'Запрос открыт для бизнеса',
  offer:'Предложение отправлено университету', answer:'Решение по партнёру сохранено', evaluate:'Отзыв сохранён',
  draft:'План пилота сохранён', approve:'Пилот согласован', measure:'Результат записан', decide:'Итоговое решение записано',
  scale:'Практика открыта другим кампусам', publish:'Идея опубликована', decline:'Идея закрыта', assign:'Ответственный и срок сохранены',
  target:'Порог идеи обновлён', expedite:'Идея передана на рассмотрение',
}

function initialPerson() {
  try { return people.find(p => p.id === localStorage.getItem('kampact.demo.profile')) ?? demoGuest }
  catch { return demoGuest }
}

function writeError(error: unknown) {
  if (error instanceof DOMException && error.name === 'QuotaExceededError')
    return 'В браузере недостаточно места. Уменьшите вложения и повторите сохранение.'
  if (error instanceof DOMException && error.name === 'SecurityError')
    return 'Браузер запретил сохранение. Разрешите локальное хранилище и попробуйте снова.'
  const code=error && typeof error==='object' && 'code' in error ? String(error.code) : ''
  if (/permission-denied/.test(code)) return 'Недостаточно прав. Проверьте профиль и доступ к кампусу.'
  if (/unavailable|network-request-failed/.test(code) || (error instanceof TypeError && /fetch|network/i.test(error.message))) return 'Не удалось подтвердить сохранение. Проверьте соединение и откройте проект ещё раз.'
  return error instanceof Error && !(error instanceof SyntaxError) && /^[А-ЯЁа-яё]/.test(error.message) ? error.message : cloud ? 'Не удалось подтвердить сохранение. Проверьте соединение и откройте проект ещё раз.' : 'Не удалось сохранить запись. Проверьте доступ к хранилищу браузера.'
}

type Nav = {id:View;label:string}
const studentNav: Nav[] = [
  {id:'home',label:'Главная'}, {id:'feed',label:'Идеи'}, {id:'inProgress',label:'В реализации'}, {id:'library',label:'Результаты'},
  {id:'mine',label:'Мои идеи'}, {id:'saved',label:'Сохранённое'}, {id:'alerts',label:'Уведомления'}, {id:'global',label:'Global'}, {id:'profile',label:'Профиль'}, {id:'settings',label:'Настройки'},
]
const adminNav: Nav[] = [{id:'overview',label:'Обзор кампуса'}, {id:'moderation',label:'Модерация'}, {id:'reviewQueue',label:'Очередь рассмотрения'}, {id:'active',label:'Активные проекты'}, {id:'resources',label:'Запросы на ресурсы'}, {id:'agreements',label:'Партнёрства'}, {id:'feed',label:'Все идеи'}, {id:'lab',label:'Impact Lab'}, {id:'library',label:'Библиотека решений'}, {id:'analytics',label:'Аналитика'}, {id:'global',label:'Global'}]
const businessNav: Nav[] = [{id:'partners',label:'Кабинет партнёра'},{id:'opportunities',label:'Доступные инициативы'},{id:'requests',label:'Запросы университетов'},{id:'offers',label:'Мои предложения'},{id:'partnerships',label:'Мои партнёрства'},{id:'participation',label:'Результаты участия'}]

const guestPerson:Person={id:'guest',role:'student',name:'Гость',campus:'public'}
const demoGuest:Person={...guestPerson,campus:people[0].campus}
const profiles=[
  {person:demoGuest,label:'Гость',audience:'guest'},
  {person:people[0],label:'Студент №1 · Алия С.',audience:'student'},
  {person:people[1],label:'Студент №2 · Данияр К.',audience:'student'},
  {person:people[2],label:'Администратор университета',audience:'admin'},
  {person:people[3],label:'Партнёр',audience:'business'},
] as const
campusNames.public='KAMPACT'
function App() {
  const [,languageChanged]=useState(0)
  useEffect(()=>{const refresh=()=>languageChanged(n=>n+1);window.addEventListener('kampact:language',refresh);return ()=>window.removeEventListener('kampact:language',refresh)},[])
  const [route, setRoute] = useState(location.hash)
  const [person, setPerson] = useState<Person>(initialPerson)
  useEffect(() => {
    const change = () => {
      const next=location.hash
      const card=document.activeElement?.closest<HTMLElement>('[data-file-id]')
      const number=card?.querySelector<HTMLElement>('.plate-number')
      if(!card || !number || next.split('?')[0]!=='#demo/'+card.dataset.fileId || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches){setRoute(next);return}
      number.style.viewTransitionName='project-number'
      document.documentElement.classList.add('file-transition')
      let target:HTMLElement|null=null
      const transition=document.startViewTransition(()=>{
        flushSync(()=>setRoute(location.hash)); number.style.viewTransitionName=''
        target=document.querySelector<HTMLElement>('[data-open-file-number]')
        if(target)target.style.viewTransitionName='project-number'
      })
      void transition.finished.finally(()=>{number.style.viewTransitionName='';if(target)target.style.viewTransitionName='';document.documentElement.classList.remove('file-transition')})
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  function choose(next: Person, path='demo') {
    try { localStorage.setItem('kampact.demo.profile',next.id) } catch { /* Profile still works within this visit. */ }
    setPerson(next)
    location.hash=path
  }
  useEffect(()=>{if(cloud && import.meta.env.MODE==='spark' && location.pathname==='/')history.replaceState(null,'','/account'+location.search+location.hash)},[])
  if (cloud) return <Suspense fallback={<p role="status">{tr("Подключение…")}</p>}><CloudGate guest={auth=><Workspace key="guest" person={guestPerson} route={route} guest={auth}/>}>{(account,exit)=><Workspace key={account.id+account.campus+account.role} person={account} route={route} logout={exit}/>}</CloudGate></Suspense>
  return <Workspace key={person.id} person={person} route={route} guest={person.id===demoGuest.id ? ()=>choose(people[0]) : undefined} switchPerson={next => choose(next)}/>
}

function Workspace({ person, route, switchPerson, logout, guest }: { person: Person; route: string; guest?:(mode:'register'|'login')=>void; logout?:()=>void; switchPerson?: (next: Person) => void }) {
  const [online,setOnline]=useState(navigator.onLine)
  useEffect(()=>{const sync=()=>setOnline(navigator.onLine);window.addEventListener('online',sync);window.addEventListener('offline',sync)
    return ()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync)}},[])
  const theme=useTheme()
  const Appearance=theme==='system'?Monitor:theme==='light'?Sun:Moon
  const role = person.role
  const [intent,setIntent]=useState('')
  const dialog=useRef<HTMLDialogElement>(null)
  const ask=(target:string)=>{setIntent(target);dialog.current?.showModal()}
  const gate=(mode:'register'|'login')=>{
    sessionStorage.setItem('kampact.return',intent || location.hash || '#demo')
    dialog.current?.close()
    guest?.(mode)
  }
  const [initiatives, setInitiatives] = useState<Initiative[]>([])
  const [loaded, setLoaded] = useState(false)
  const saving = useRef(false)
  const origin = useRef<View | null>(null)
  const mobileMenu = useRef<HTMLButtonElement>(null)
  const nav = useRef<HTMLElement>(null)
  const identity = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [readError, setReadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  const baseNav = guest ? studentNav.filter(n=>['home','feed','inProgress','library','global','profile'].includes(n.id)) : role === 'student' ? studentNav : role === 'admin' ? adminNav : businessNav
  const visibleNav:Nav[]=[baseNav[0],{id:'campus',label:'Кампус'},...baseNav.slice(1)]
  const [path,queryString] = route.split('?')
  const params = new URLSearchParams(queryString)
  const choices:Record<string,string>=!cloud?{north:campusNames.north,south:campusNames.south}:guest?sampleCampuses:{...sampleCampuses,[person.campus]:campusNames[person.campus] || person.campus}
  const requested=params.get('campus') || ''
  const scope=Object.prototype.hasOwnProperty.call(choices,requested)?requested:(guest && cloud?'demo-defense':person.campus)
  const listView = path==='#demo/view/about'?'about':visibleNav.find(n=>'#demo/view/'+n.id === path)?.id
  const unknownView = path.startsWith('#demo/view/') && !listView
  const view = listView ?? (route.startsWith('#demo/') && !route.startsWith('#demo/view/') ? origin.current : null) ?? visibleNav[0].id
  const setView = (v:View,idea?:string)=>{ location.hash='demo/view/'+v+(idea?'?idea='+encodeURIComponent(idea):'') }
  const selectedId = path.startsWith('#demo/view/') ? '' : path.slice(6)
  const showCreate = !guest && selectedId === 'new' && role === 'student'
  const open = (id: string) => { if(guest && id==='new'){ask('#demo/new');return} if (!selectedId) origin.current = view; setError(''); location.hash = 'demo/' + id + (view==='campus' && scope!==person.campus?'?campus='+encodeURIComponent(scope):'') }
  const close = () => { setError(''); location.hash = params.has('campus')?'demo/view/campus?campus='+encodeURIComponent(scope):origin.current ? 'demo/view/' + origin.current : 'demo' }
  useEffect(()=>{
    if(guest && (selectedId==='new' || view==='profile')){setIntent(route);dialog.current?.showModal()}
  },[route,!!guest])
  const [catalogChoices,setCatalogChoices]=useState<Partial<Record<View,typeof defaultFilters>>>({})
  const {order,search,categoryFilter,stage,since}=catalogChoices[view] ?? defaultFilters
  const changeFilters=(patch:Partial<typeof defaultFilters>)=>setCatalogChoices(previous=>({...previous,[view]:{...defaultFilters,...previous[view],...patch}}))
  const hasFilters=!!(search || stage || since || categoryFilter!==defaultFilters.categoryFilter)
  const [busy,setBusy]=useState(false)
  const [showDemoMenu, setShowDemoMenu] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [personal,setPersonal]=useState(()=>{try{return cloud?emptyPersonal():readPersonal(person)}catch{return emptyPersonal()}})
  useEffect(()=>{
    if (guest)return
    if (cloud) {
      if (person.role!=='student')return
      let live=true,sequence=0,stop:(()=>void)|undefined
      const fail=()=>{if(live)setError('Не удалось загрузить личные данные. Проверьте соединение и права.') }
      void import('./cloud/firebase').then(async client=>{
        const refresh=async()=>{const n=++sequence;try{const value=await client.privateData();if(live && n===sequence)setPersonal(value.data)}catch{fail()}}
        stop=await client.privateSignal(person.id,refresh,fail)
        if(!live)stop()
      }).catch(fail)
      return ()=>{live=false;stop?.()}
    }
    const refresh=()=>{try{setPersonal(readPersonal(person))}catch(e){setError(writeError(e))}}
    refresh();window.addEventListener('storage',refresh);return ()=>window.removeEventListener('storage',refresh)
  },[person])

  async function editPersonal(edit:PersonalEdit) {
    try {setPersonal(cloud?await (await import('./cloud/firebase')).editPrivate(edit):await changePersonal(person,edit));setError('');return true}
    catch(e){setError(writeError(e));return false}
  }
  const inbox=useMemo(()=>notifications(initiatives,person),[initiatives,person])
  const unread=inbox.filter(n=>!personal.read.includes(n.id)).length
  const mark=(ids:string[])=>{void editPersonal(d=>({...d,read:[...new Set([...d.read,...ids])]}))}
  function saveItem(id:string) {
    if(guest){ask('#demo/'+id+'?intent=save');return}
    const active=!personal.saved.includes(id)
    void editPersonal(d=>({...d,saved:setMembership(d.saved,id,active)})).then(ok=>{if(ok)setToast(active?'Сохранено':'Удалено из сохранённых')})
  }
  const storedDraft=personal.drafts.find(d=>d.id===params.get('draft'))


  const watchGlobal=cloud && view==='global' && person.role!=='business'
  useEffect(() => {
    let active = true, revision = 0
    let stop: (()=>void) | undefined
    async function refresh() {
      const current=++revision
      try {
        const rows = await repository.list(person)
        const items = guest ? rows.filter(item=>item.published) : rows
        if (active && current===revision) { setInitiatives(items); setReadError(false) }
      } catch {
        if (active && current===revision) {
          setInitiatives([]);setReadError(true)
        }
      } finally {
        if (active && current===revision) setLoaded(true)
      }
    }
    if(guest && cloud){
      void import('./cloud/publicCatalog').then(async m=>{
        if(!active)return
        setInitiatives(m.examples);setLoaded(true)
        const failed=()=>{if(active){setReadError(true);setInitiatives(m.examples)}}
        try{stop=await m.watchPublicIdeas(rows=>{if(active){setInitiatives(rows);setReadError(false)}},failed);if(!active)stop()}catch{failed()}
      }).catch(()=>{if(active){setReadError(true);setLoaded(true)}})
      return ()=>{active=false;stop?.()}
    }
    if (cloud) {
      const denied=async()=>{
        if(!active)return
        setReadError(true)
        try {await (await import('./cloud/firebase')).request('/api/session')} catch {if(active)window.dispatchEvent(new Event('kampact:access'))}
      }
      void import('./cloud/firebase').then(m=>m.signals(person.campus,watchGlobal,refresh,denied)).then(unsubscribe=>{if(active)stop=unsubscribe;else unsubscribe()}).catch(()=>{if(active)setReadError(true)})
      return ()=>{active=false;stop?.()}
    }
    void refresh()
    window.addEventListener('storage', refresh)
    return () => { active = false; window.removeEventListener('storage', refresh) }
  }, [person, retry, watchGlobal])

  async function commit(command: Command) {
    if(guest){ask(location.hash);return false}
    if (saving.current) {setToast('Дождитесь сохранения предыдущего действия.');return false}
    const action = command.type === 'act' ? command.action : null
    const record = command.type === 'act' ? initiatives.find(i => i.id === command.id) : null
    if (action?.type === 'decline' || (action?.type === 'decide' && action.decision === 'close')) {
      if (!window.confirm(tr('Закрыть идею? Участники увидят причину в истории, а сбор предложений завершится.'))) return false
    }
    const decisionPrompt = action?.type === 'approve' ? 'Согласовать план и запустить пилот?'
      : action?.type === 'measure' ? 'Зафиксировать измерение и передать результат на итоговое решение?'
      : action?.type === 'scale' ? 'Открыть результаты этой практики другим университетам?'
      : action?.type === 'decide' && action.decision === 'implement' ? 'Зафиксировать постоянное внедрение и добавить результат в библиотеку?'
      : null
    if (decisionPrompt && !window.confirm(tr(decisionPrompt))) return false
    if (action?.type === 'edit' && record?.published && (action.fields.title !== record.title || action.fields.description !== proposal(record)
      || action.fields.category !== record.category || (action.fields.benefit || '') !== (record.benefit || ''))) {
      if (!window.confirm(tr('Опубликовать изменения? Голоса за прежнюю версию будут сняты.'))) return false
    }
    saving.current = true
    setBusy(true)
    setToast('')
    try {
      const updated = await repository.execute(person, command)
      setInitiatives(updated)
      if (command.type === 'create') setToast(updated.find(i=>i.id===command.initiative.id)?.published?'Идея опубликована':'Идея передана на модерацию')
      if (command.type === 'threshold') setToast('Порог кампуса сохранён')
      if (command.type === 'adopt') setToast('Практика предложена вашему кампусу')
      if (action?.type === 'support' && command.type === 'act') {
        const supported = updated.find(i => i.id === command.id)?.supporters.includes(person.id)
        setToast(supported ? 'Ваш голос учтён' : 'Ваш голос отозван')
      } else if (action?.type === 'join' && command.type === 'act') {
        setToast(updated.find(i => i.id === command.id)?.members?.includes(person.id) ? 'Вы в команде проекта' : 'Вы вышли из команды')
      } else if (action?.type==='enrol') setToast(action.active?'Запись на испытание':'Запись отменена')
      else if (action?.type==='interest') setToast(action.active?'Интерес учтён':'Интерес отозван')
      else if (action && action.type in messages) setToast(messages[action.type as keyof typeof messages])
      setError('')
      return true
    } catch (e) {
      setError(writeError(e))
      return false
    } finally { saving.current = false;setBusy(false) }
  }
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const descriptions:Partial<Record<View,string>>={
    moderation:'Проверьте новые предложения и дайте автору ответ.',reviewQueue:'Идеи, ожидающие оценки и решения университета.',
    active:'Запущенные пилоты и проекты, готовые к оценке результата.',resources:'Откройте запрос или уточните, какая помощь нужна команде.',
    agreements:'Предложения бизнеса и решения университета по участию.',analytics:'Публикации, этапы и согласованные затраты вашего кампуса.',
    saved:'Идеи, к которым вы хотите вернуться.',settings:'Оформление и уведомления вашего профиля.',
    opportunities:'Проекты, для которых университет открыл запрос на помощь.',requests:'Ресурсы и форматы участия по открытым запросам.',
    offers:'Предложения, отправленные от вашего имени, и ответы университета.',partnerships:'Согласованные форматы участия в проектах.',
    participation:'Итоги внедрённых проектов с вашим согласованным участием.'
  }
  const currentLabel = unknownView ? 'Раздел недоступен' : showCreate ? 'Предложить идею' : selectedId ? 'Досье идеи' : view==='about' ? 'О KAMPACT' : view === 'overview' ? 'Панель университета' : visibleNav.find(n=>n.id===view)?.label
  useEffect(() => { setNavOpen(false); setShowDemoMenu(false); window.scrollTo(0, 0) }, [route])
  useEffect(() => {
    if (!showDemoMenu && !navOpen) return
    if (navOpen && !showDemoMenu) {
      const current = nav.current?.querySelector<HTMLButtonElement>('.nav-disclosure[data-open="true"] [aria-current="page"], .nav-toggle[data-current-group="true"][aria-expanded="false"]') ?? nav.current?.querySelector<HTMLButtonElement>('button')
      current?.focus({ preventScroll: true })
    }
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setShowDemoMenu(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (showDemoMenu) { setShowDemoMenu(false); identity.current?.focus() }
      else { setNavOpen(false); mobileMenu.current?.focus() }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', escape) }
  }, [showDemoMenu, navOpen])
  const [publicFallback,setPublicFallback]=useState<Initiative|null>(null)
  useEffect(()=>{
    setPublicFallback(null)
    if(guest || !cloud || !loaded || !selectedId || selectedId==='new' || initiatives.some(i=>i.id===selectedId))return
    let live=true
    void import('./cloud/publicCatalog').then(m=>m.loadPublicIdeas()).then(rows=>{if(live)setPublicFallback(rows.find(i=>i.id===selectedId) || null)}).catch(()=>{})
    return ()=>{live=false}
  },[guest,loaded,selectedId,initiatives])
  const [campusPublic,setCampusPublic]=useState<Initiative[]>([])
  useEffect(()=>{
    if((view!=='campus' && !(!!selectedId && params.has('campus'))) || scope===person.campus || (guest && cloud))return
    let live=true,stop:(()=>void)|undefined
    if(!cloud){
      setCampusPublic([])
      void repository.list({...demoGuest,campus:scope}).then(rows=>{
        if(live)setCampusPublic(rows.filter(i=>i.published).map(i=>({
          id:i.id,number:i.number,campus:scope,title:i.title,category:i.category,location:i.location,
          description:proposal(i),benefit:i.benefit,author:'',createdAt:i.createdAt,status:i.status,published:true,
          publicCopy:true,publicVotes:i.supporters.length,decisionNote:i.decisionNote,supporters:[],solutions:[],history:[]
        })))
      }).catch(()=>{if(live)setError('Не удалось прочитать идеи')})
      return ()=>{live=false}
    }
    void import('./cloud/publicCatalog').then(async m=>{
      if(live)setCampusPublic(m.examples)
      if(cloud && live){stop=await m.watchPublicIdeas(rows=>{if(live)setCampusPublic(rows)},()=>{});if(!live)stop()}
    }).catch(()=>{})
    return ()=>{live=false;stop?.()}
  },[scope,view,!!guest,person.campus,selectedId])
  const recentKey=JSON.stringify(["kampact.recent",cloud,person.campus,person.role,person.id])
  const selected = initiatives.find((item) => item.id === selectedId) ?? publicFallback ?? campusPublic.find(i=>i.id===selectedId) ?? null
  useEffect(()=>{if(selected?.id===selectedId && loaded && !readError)rememberIdea(recentKey,selectedId)},[selected?.id,selectedId,loaded,readError,recentKey])
  useEffect(() => { document.title = (selected?.title ?? tr(currentLabel ?? 'Идеи кампуса')) + ' · KAMPACT' }, [selected?.title, currentLabel,document.documentElement.lang])
  const filtered = useMemo(() => {
    const rows=initiatives.filter(i=>view==='global' ? i.status==='scaled' : view==='saved' ? personal.saved.includes(i.id) : view==='inProgress' ? ['pilot','decision'].includes(i.status) :
      view==='library' ? hasDecisionRecord(i) : (role!=='student' || !!i.published))
    return searchIdeas(rows,{search,category:categoryFilter==='Все направления'?'':categoryFilter,stage,since,order})
  },[initiatives,view,role,personal.saved,search,categoryFilter,stage,since,order])

  function vote(id: string) {
    if(guest){ask('#demo/'+id+'?intent=vote');return}
    void commit({ type: 'act', id, action: { type: 'support', active: !initiatives.find(i => i.id === id)?.supporters.includes(person.id) } })
  }

  async function createIdea(idea: Initiative) {
    if (await commit({ type: 'create', initiative: idea })) {
      if(storedDraft) await editPersonal(d=>({...d,drafts:d.drafts.filter(row=>row.id!==idea.id)}))
      open(idea.id)
      return true
    }
    return false
  }

  async function resetDemo() {
    if (!window.confirm('Восстановить начальное демо кампуса «' + campusNames[person.campus] + '»? Созданные здесь идеи, голоса и решения будут удалены.')) return
    if (!await commit({ type: 'reset' })) return
    close()
    setShowDemoMenu(false)
    setToast('Демоданные восстановлены')
  }

  function navigate(id: View) {
    if(guest && id==='profile'){ask('#demo/view/profile');return}
    setNavOpen(false)
    setError('')
    setView(id)
  }
  const onCampus=view==='campus' || params.has('campus')
  const catalogScope=onCampus && scope!==person.campus && !(guest && cloud) ? campusPublic : initiatives
  const searchable=readError && !guest ? [] : catalogScope.filter(i=>(!onCampus || (i.sampleCampus || i.campus || person.campus)===scope) && (!guest || i.published) && (role!=='business' || (i.partnerNeed && ['review','pilot'].includes(i.status) && (i.campus || person.campus)===person.campus)))
  const viewedRequest=role==="business" && view==="requests" ? searchable.find(i=>i.id===params.get("idea")) : undefined
  useEffect(()=>{if(viewedRequest && loaded && !readError)rememberIdea(recentKey,viewedRequest.id)},[viewedRequest?.id,recentKey,loaded,readError])
  const shortcuts = visibleNav.filter(n => (role === 'student' ? ['home', 'feed', 'mine'] : role==='business' ? ['partners','requests','offers'] : ['overview', 'feed', 'lab']).includes(n.id))
  const icons: Partial<Record<View, typeof Home>> = { saved:Bookmark,settings:Settings,moderation:ShieldCheck,reviewQueue:ListChecks,active:Layers,resources:Package,agreements:Handshake,analytics:ChartColumn,opportunities:Lightbulb,requests:Package,offers:Send,partnerships:Handshake,participation:Award,overview: Eye, feed: ClipboardList, lab: Lightbulb, library: BookOpen, global: Globe, home: Home, alerts: Bell, profile: User, partners: Briefcase, mine: Lightbulb, inProgress: Layers }

  const profile=profiles.find(p=>p.person.id===person.id || (person.role==='admin' && p.person.role==='admin')) ?? profiles[0]
  const picker=switchPerson && <div className="local-picker" ref={menu}>
    <small>{tr("Демонстрация")}</small>
    <button ref={identity} aria-expanded={showDemoMenu} onClick={()=>setShowDemoMenu(!showDemoMenu)}><RoleMark audience={profile.audience}/><span>{tr(profile.label)}</span><ChevronDown size={14}/></button>
    {showDemoMenu && <div className="local-options">{profiles.map(({person:next,label,audience})=><button key={next.id} aria-pressed={profile.person.id===next.id} onClick={()=>{setShowDemoMenu(false);setNavOpen(false);switchPerson(next)}}><RoleMark audience={audience} size={18}/><span>{tr(label)}</span>{profile.person.id===next.id && <Check size={16}/>}</button>)}{role==="admin" && <button onClick={resetDemo}>{tr("Сбросить демоданные кампуса")}</button>}</div>}
  </div>
  return (
    <div className={role === 'student' && view === 'home' && (!selectedId || showCreate) && (!readError || guest) && !unknownView ? 'campus-workspace campus-home' : 'campus-workspace platform-page'} data-audience={guest?'guest':role} data-role={role} data-view={view} onClickCapture={event => {
      if (event.detail > 1 && event.target instanceof Element && event.target.closest('button') && !event.target.closest('.nav-toggle')) { event.stopPropagation(); event.preventDefault() }
    }}>
      <aside className="sidebar"><a href="#demo" className="brand" aria-label="KAMPACT"><Wordmark/>{switchPerson && <small className="phone-demo">{tr("Демо")}</small>}</a>
        <button className="campus-switch" onClick={()=>navigate('campus')}><Landmark size={19}/><span><small>{cloud?tr("Кампус"):tr("Демо-кампус")}</small><strong>{tr(choices[scope])}</strong></span></button>
        <nav data-picker={!!switchPerson} id="campus-nav" ref={nav} onBlur={e=>{
          if (navOpen && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== mobileMenu.current) setNavOpen(false)
        }} className={navOpen ? "main-nav expanded" : "main-nav"} aria-label={tr("Разделы кампуса")}>
          <WorkspaceNavigation entries={visibleNav} current={view} audience={guest?'guest':role} icons={icons} navigate={navigate} unread={personal.showCount ? unread : 0}/>
          {picker}
        </nav>
        {!switchPerson && <div className="sidebar-bottom profile-row"><span className="avatar">{person.name[0]}</span><span className="profile-copy"><strong>{person.role==='admin' ? tr("Команда университета") : guest?tr('Гость'):person.name}</strong><span>{person.role==='admin' ? tr("Ответственный") : campusNames[person.campus]}</span></span><i className="online-dot"/></div>}
      </aside>
      {navOpen && <button className="nav-scrim" tabIndex={-1} aria-label={tr("Закрыть меню разделов")} onClick={()=>setNavOpen(false)}/>}
      {visibleNav.length > 1 && <nav className="mobile-tabs" aria-label={tr("Быстрая навигация")}>{shortcuts.map(n => {
        const Icon = icons[n.id] ?? Layers
        return <button key={n.id} aria-current={view===n.id && !selectedId ? 'page' : undefined} onClick={()=>navigate(n.id)}><Icon size={20}/>{tr(n.id==='partners'?'Кабинет':n.id==='requests'?'Запросы':n.id==='offers'?'Предложения':n.label)}</button>
      })}<button type="button" className="mobile-menu" ref={mobileMenu} aria-expanded={navOpen} aria-controls="campus-nav" onClick={()=>setNavOpen(!navOpen)}><Menu size={20}/>{tr("Разделы")}</button></nav>}
      <div className="main-area"><header className="topbar"><div className="breadcrumb"><span>KAMPACT</span><ChevronRight size={14}/> <strong>{tr(currentLabel || "")}</strong></div><div className="top-actions">{switchPerson && <span className="workspace-demo">{tr("Демонстрация")}</span>}<QuickSearch recentKey={recentKey} items={searchable} sections={visibleNav.filter(n=>!(guest && n.id==='profile'))} personId={person.id} navigate={navigate} open={role==='business'?id=>setView('requests',id):open}/><label className="appearance-control" title={tr("Оформление")}><Appearance size={17}/><select value={theme} aria-label={tr("Оформление")} onChange={e=>setTheme(e.target.value as ThemeChoice)}>{(["system","light","dark"] as const).map(value=><option key={value} value={value}>{tr({system:"Системная",light:"Светлая",dark:"Тёмная"}[value])}</option>)}</select></label><LanguageMenu/>{switchPerson ? null : guest ? <><button className="secondary-button" onClick={()=>guest('login')}>{tr("Войти")}</button><button className="action-dark" onClick={()=>guest('register')}>{tr("Регистрация")}</button></> : <><span className="demo-pill"><span/>{cloud?tr("Кампус онлайн"):tr("Демо-среда")}</span><div className="person-control" ref={menu}><button ref={identity} className="identity" aria-expanded={showDemoMenu} onClick={()=>setShowDemoMenu(!showDemoMenu)}><b>{role==='admin'?tr("У"):person.name[0]}</b>{!cloud && <span className="mobile-demo">{tr("Демо")}</span>}{role==='admin' ? tr("Университет") : person.name} <ChevronDown size={12}/></button>
          {showDemoMenu && <div className="demo-menu"><button onClick={logout}>{tr("Выйти из аккаунта")}</button></div>}
        </div></>}
</div></header>
      {!cloud && !online && <p className="panel" role="status">{tr("Без интернета · изменения сохраняются в этом браузере.")}</p>}
      {cloud && !online && <p className="panel" role="status">{tr("Нет подключения к интернету")}</p>}
      {readError && guest && <p className="panel" role="status">{tr("Публичный каталог временно недоступен. Показан демо-пример.")} <button onClick={()=>setRetry(n=>n+1)}>{tr("Повторить чтение")}</button></p>}
      {readError && !guest && <section className="gallery read-error" role="alert"><h2>{tr("Не удалось прочитать идеи")}</h2><p>{cloud?tr("Проверьте соединение и доступ к кампусу."):tr("Проверьте доступ к локальному хранилищу браузера. Сохранённые записи остаются на месте.")}</p><button className="secondary-button" onClick={()=>setRetry(n=>n+1)}>{tr("Повторить чтение")}</button></section>}
      {(!readError || guest) && selectedId && !showCreate && (role === 'business' || !selected) ? <main className="gallery"><h1>{loaded ? tr("Идея недоступна") : tr("Загружаем идею…")}</h1>{loaded && <><p>{tr("Проверьте ссылку и выбранный профиль.")}</p>{guest && <button className="action-dark" onClick={()=>gate('login')}>{tr("Войти")}</button>} <button className="secondary-button" onClick={close}>{tr("В кабинет")}</button></>}</main> : null}
      {unknownView && <main className="gallery missing-page"><code>404</code><h1>{tr("Раздел недоступен")}</h1><p>{tr("Выберите раздел для текущего профиля.")}</p><button className="action-dark" onClick={()=>navigate(visibleNav[0].id)}>{tr("В кабинет")}</button></main>}
      {(!readError || guest) && !unknownView && (!selectedId || showCreate) ? <main className="gallery" key={person.id+view}>
        {view!=='home' && view!=='campus' && <header className="gallery-heading"><div><small className="overline">{guest ? tr("Открытый кампус · демо") : view==='overview' ? new Intl.DateTimeFormat(document.documentElement.lang,{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()) : role==='student' ? (person.admission==='open' ? tr('Кабинет участника') : tr("Студенческий кабинет")) : role==='admin' ? tr("Кабинет университета") : tr("Партнёрства")}</small><h1>{view==='overview' ? tr("Состояние кампуса") : view==='global' ? 'KAMPACT Global' : view==='about' ? tr('О KAMPACT') : tr(visibleNav.find(n=>n.id===view)?.label || '')}</h1>
          <p>{view === 'feed' ? tr("Найдите проект по интересам и помогите ему вырасти.") : view === 'mine' ? tr("Ваши предложения и история их развития.") : view === 'library' ? tr("Реализованные идеи, результаты пилотов и опыт команды.") : view==='global' ? tr('Проверенные решения и условия их адаптации в другом кампусе.') : view==='partners' ? tr("Помогите согласованным проектам оборудованием, экспертизой или услугами.") : view==='overview' ? tr("Обзор инициатив, решений и следующих шагов команды университета.") : view==='alerts' ? tr("Изменения в идеях, которые вы предложили или поддержали.") : view==='inProgress' ? tr("Идеи на пилоте и проекты с измеренным результатом.") : view==='lab' ? tr("Планы пилотов, критерии успеха и результаты измерений.") : view==='profile' ? tr("Ваше участие в проектах кампуса.") : tr(descriptions[view] || "")}</p></div>
          {role === 'student' && ['home','feed','mine','saved','inProgress','library'].includes(view) && <button className="action-dark" onClick={()=>open('new')}><Plus size={18}/>{tr("Предложить идею")}</button>}
        </header>}
        
        {!loaded ? <div className="loading-ledger" role="status"><span>{tr("Загрузка идей…")}</span><i/><i/></div> : view==='campus' ? <Campus publicEvents={!!guest || role==='business' || scope!==person.campus} canOpen={item=>role!=='business' || (scope===person.campus && !!item.partnerNeed && ['review','pilot'].includes(item.status))} local={!cloud} editBrief={!cloud && role==='admin' && person.campus===scope} key={scope} scope={scope} choices={choices} items={((!guest || !cloud) && scope!==person.campus?campusPublic:initiatives).filter(i=>(i.sampleCampus || (i.campus || person.campus))===scope)} choose={id=>{location.hash='demo/view/campus?campus='+encodeURIComponent(id)}} open={role==='business'?id=>setView('requests',id):open} create={(guest && cloud) || (role==='student' && scope===person.campus)?()=>open('new'):undefined}/> : view==='about'?<AboutKampact demo={!cloud} role={guest?'guest':role} go={navigate}/> : view === 'global' && (!guest || !cloud) ? <Global open={open} changeCampus={switchPerson ? ()=>switchPerson(person.campus==='north'?people[4]:people[2]) : undefined} items={initiatives} person={person} commit={commit}/> :
        role === 'business' ? <Business key={view} view={view} go={setView} focusId={params.get('idea')} items={initiatives} commit={commit}/> :
        view === 'overview' ? <University items={initiatives} person={person} open={open} commit={commit} go={setView}/> :
        role==='admin' && ['moderation','reviewQueue','active','lab','resources','agreements'].includes(view) ? <WorkQueue key={view} view={view} items={initiatives} open={open}/> :
        view==='mine' ? <MyIdeas items={initiatives} person={person} drafts={personal.drafts.filter(d=>!initiatives.some(i=>i.id===d.id))} open={open} remove={id=>{if(window.confirm(tr('Удалить этот черновик?'))) void editPersonal(d=>({...d,drafts:d.drafts.filter(x=>x.id!==id)}))}}/> :
        view==='alerts' ? <Inbox entries={inbox} read={personal.read} mark={mark} open={open}/> :
        view==='analytics' ? <Analytics items={initiatives}/> :
        view==='settings' ? <SettingsPage data={personal} edit={editPersonal}/> :
        view==='profile' && guest ? <button className="action-dark" onClick={()=>ask('#demo/view/profile')}>{tr("Войти в кабинет")}</button> : view==='profile' ? <Profile items={initiatives} person={person} open={open}/> :
        view==='home' ? <StudentHub guest={!!guest} items={initiatives} person={person} open={open} go={setView} vote={vote}/> : <>
          <section className="discovery" aria-label={tr("Настройки каталога")}>
            <div className="sort-tabs">{[['new','Новые'],['popular','Популярные'],['stage','По этапу']].map(([id,label])=><button aria-pressed={order===id} key={id} onClick={()=>changeFilters({order:id})}>{tr(label)}</button>)}</div>
            <label className="idea-search"><Search size={16}/><input aria-label={tr("Поиск идей")} placeholder={tr("Найти идею")} value={search} onChange={e=>changeFilters({search:e.target.value})}/></label>
            <select aria-label={tr("Категория идей")} value={categoryFilter} onChange={e=>changeFilters({categoryFilter:e.target.value})}>
              {['Все направления',...new Set([...categories,...initiatives.map(i=>i.category)])].map(c=><option key={c} value={c}>{tr(c)}</option>)}</select>
            <details className="more-filters"><summary><SlidersHorizontal size={15}/>{tr(" Фильтры")}{stage || since?tr(" · активны"):''}</summary><div>
            <label>{tr("Этап инициативы")}<select value={stage} onChange={e=>changeFilters({stage:e.target.value})}><option value="">{tr("Все этапы")}</option>{stages.map(t=><option key={t} value={t}>{tr(t)}</option>)}</select></label>
            <label>{tr("Опубликовано с")}<input type="date" value={since} onChange={e=>changeFilters({since:e.target.value})}/></label></div></details>{hasFilters && filtered.length>0 && <button className="filter-reset text-action" onClick={()=>changeFilters(defaultFilters)}><X size={14}/>{tr("Сбросить фильтры")}</button>}
          </section>
          <section className={view === 'library' ? 'journal-list' : 'idea-grid'} aria-label={tr("Идеи")}>
            {filtered.map(item=>['library','global'].includes(view) ? <JournalEntry key={item.id} item={item} open={()=>open(item.id)}/> : <IdeaCard key={item.id} idea={item} open={()=>open(item.id)} person={person} vote={vote} extra={role==='student' && <SaveButton saved={personal.saved.includes(item.id)} change={()=>saveItem(item.id)}/>}/> )}
          </section>
          {!filtered.length && <p className="result-empty">{hasFilters ? <>{tr("По этим условиям идей пока нет. ")}<button className="return-link" onClick={()=>changeFilters(defaultFilters)}>{tr("Сбросить фильтры")}</button></> : view === 'library' ? tr("Здесь появятся решения университета и итоги испытаний.") : view==='global'?tr('Здесь появятся практики, которые кампусы открыли для масштабирования.'):(view==='saved' || view==='inProgress') ? <>{tr(view==='saved'?'Сохраняйте идеи из каталога, чтобы вернуться к ним позже.':'Здесь появятся пилоты, согласованные университетом.')} <button className="return-link" onClick={()=>navigate('feed')}>{tr("Все идеи")}</button></> : tr("Здесь пока нет идей.")}</p>}
        </>}
      </main> : null}
      {publicFallback && <p className="panel" role="status">{tr("Публичное досье. Участие доступно только в кампусе этой инициативы.")}</p>}
      {error && !showCreate && <div className="toast toast-error" role="alert"><CircleAlert size={18}/><span>{tr(error)}</span><button aria-label={tr("Закрыть")} onClick={()=>setError('')}><X size={16}/></button></div>}
      {(!readError || guest) && selected && role!=='business' && <InitiativeDialog items={initiatives} readOnly={!!selected.publicCopy && (!guest || !cloud)} intent={params.get('intent')} guestAction={guest ? target=>ask('#demo/'+selected.id+'?'+target) : undefined} key={selected.id} saved={personal.saved.includes(selected.id)} toggleSave={()=>saveItem(selected.id)} tab={params.get('tab')} selectTab={tab=>{const next=new URLSearchParams();if(tab!=='description')next.set('tab',tab);if(params.has('campus'))next.set('campus',scope);location.hash='demo/'+selected.id+(next.size?'?'+next:'')}} item={selected} person={person} close={close} act={action => commit({ type: 'act', id: selected.id, action })}/>}
      <footer className="campus-footer"><span>© KAMPACT · Digital Campus</span><span>{cloud?campusNames[person.campus]:tr("Демонстрационный прототип")}</span></footer>
      </div>
      {showCreate && params.has('draft') && !storedDraft ? <p className="toast" role="alert">{tr("Черновик недоступен. ")}<button onClick={()=>setView('mine')}>{tr("Мои идеи")}</button></p> : showCreate && <CreateIdea key={route} storedDraft={storedDraft} keepDraft={async(id,fields,materials)=>{const ok=await editPersonal(d=>({...d,drafts:[{id,fields,materials,at:new Date().toISOString()},...d.drafts.filter(x=>x.id!==id)]}));if(ok)setToast('Черновик сохранён в «Моих идеях»');return ok}} ideas={initiatives} person={person} close={close} save={createIdea} error={error}/>}
      {guest && <dialog ref={dialog} className="auth-prompt" onClose={()=>setIntent('')}><h2>{tr(switchPerson?"Переключиться на профиль студента?":"Войдите, чтобы продолжить")}</h2><p>{tr(switchPerson?"В этом профиле можно предлагать идеи и голосовать.":"Для участия нужен аккаунт кампуса.")}</p><div>{switchPerson ? <button className="action-dark" onClick={()=>switchPerson(people[0])}>{tr("Выбрать студента")}</button> : <><button className="action-dark" onClick={()=>gate('login')}>{tr("Войти")}</button> <button className="secondary-button" onClick={()=>gate('register')}>{tr("Регистрация")}</button></>} <button className="text-action" onClick={()=>dialog.current?.close()}>{tr("Закрыть")}</button></div></dialog>}
      {!error && (busy || toast) && <div className="toast" role="status">{busy ? tr("Сохранение…") : <><Check size={17}/><span>{tr(toast)}</span><button aria-label={tr("Закрыть")} onClick={()=>setToast('')}><X size={16}/></button></>}</div>}
    </div>
  )
}

export default App

