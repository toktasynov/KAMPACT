import { MaterialStrip } from '../../components/MaterialStrip'
import {t as tr} from '../../language'
import { cloud } from '../../runtime'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { makeId } from '../../storage'
import type { Initiative, Material } from '../../types'
import type { Draft } from '../personal/personalData'
import type { Person } from '../../initiativeWorkflow'
import { categories } from './ideas'

async function readMaterials(files: File[]): Promise<Material[]> {
  if (files.length > 3 || files.reduce((size, file) => size + file.size, 0) > 1024 * 1024)
    throw new Error('Выберите до трёх файлов общим размером до 1 МБ.')
  return Promise.all(files.map(file => new Promise<Material>((resolve, reject) => {
    if (!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)) {
      reject(new Error('Поддерживаются JPG, PNG, WebP и PDF.')); return
    }
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, url: String(reader.result), image: file.type.startsWith('image/') })
    reader.onerror = () => reject(new Error('Не удалось прочитать файл.'))
    reader.readAsDataURL(file)
  })))
}

export function CreateIdea({ person, close, save, error, ideas, storedDraft, keepDraft }: {
  storedDraft?: Draft; keepDraft:(id:string,fields:Record<string,string>,materials:Material[])=>Promise<boolean>
  ideas: Initiative[]; person: Person; close: () => void; save: (idea: Initiative) => Promise<boolean>; error: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draftId] = useState(()=>storedDraft?.id || makeId())
  const draftKey = 'kampact.draft.' + person.id + (storedDraft ? '.'+storedDraft.id : '')
  const [draft] = useState<Record<string,string>>(() => {
    try { const value = JSON.parse(sessionStorage.getItem(draftKey) || JSON.stringify(storedDraft?.fields || {})); return value && typeof value === 'object' ? value : {} }
    catch { return {} }
  })
  const [attachments,setAttachments]=useState(storedDraft?.materials || [])
  const [chosen,setChosen]=useState<File[]>([])
  const [preview,setPreview]=useState<Material[]>([])
  useEffect(()=>{
    const valid=chosen.length<=3 && chosen.reduce((size,file)=>size+file.size,0)<=1024*1024
    const images=valid ? chosen.filter(file=>['image/jpeg','image/png','image/webp'].includes(file.type)).map(file=>({name:file.name,url:URL.createObjectURL(file),image:true})) : []
    setPreview(images)
    return ()=>images.forEach(file=>URL.revokeObjectURL(file.url))
  },[chosen])
  async function materialsFor(form:FormData) {
    const files=form.getAll('materials').filter((f):f is File=>f instanceof File && !!f.name)
    return files.length ? readMaterials(files) : attachments
  }
  const [query,setQuery] = useState(draft.title || '')
  const [ownCategory, setOwnCategory] = useState(draft.category === 'Другое')
  const similar = query.trim().length < 3 ? [] : ideas.filter(i=>query.toLowerCase().split(/\s+/).some(word=>word.length>=3 && i.title.toLowerCase().includes(word))).slice(0,3)
  const [proof,setProof]=useState<Record<string,string>|null>(null)
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const dirty = useRef(Object.keys(draft).length > 0)
  const closeTimer = useRef<number | undefined>(undefined)
  const [closing, setClosing] = useState(false)
  function forgetDraft() {
    try { sessionStorage.removeItem(draftKey) } catch { /* Storage may be unavailable. */ }
  }
  function requestClose() {
    if (submitting.current || closing) return
    if (dirty.current && !window.confirm(tr('Закрыть форму и удалить заполненный черновик?'))) return
    forgetDraft()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { close(); return }
    setClosing(true)
    closeTimer.current = window.setTimeout(close, 200)
  }
  function textFields(form: HTMLFormElement) {
    const fields: Record<string,string> = {}
    new FormData(form).forEach((value, name) => { if (typeof value === 'string') fields[name] = value })
    return fields
  }
  function remember(form: HTMLFormElement) {
    dirty.current = true
    setProof(null)
    try { sessionStorage.setItem(draftKey, JSON.stringify(textFields(form))) } catch { /* Keep the editable form available. */ }
  }
  const [issue, setIssue] = useState('')
  const errorMessage = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (issue || error) errorMessage.current?.focus()
  }, [issue, error])
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    const first = window.matchMedia('(pointer: fine)').matches ? 'input[name=title]' : '#idea-heading'
    el?.querySelector<HTMLElement>(first)?.focus({ preventScroll: true })
    return () => { window.clearTimeout(closeTimer.current); el?.close() }
  }, [])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || closing) return
    const form = new FormData(event.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '').trim()
    const title = text('title'), description = text('description'), benefit = text('benefit')
    const category = ownCategory ? (text('customCategory') || 'Другое') : text('category')
    if (!category) { setIssue('Укажите направление идеи.'); return }
    if (!title || !description || (cloud && !benefit)) { setIssue('Добавьте название, описание и ожидаемую пользу.'); return }
    submitting.current = true
    setBusy(true); setIssue('')
    try {
      const materials = await materialsFor(form)
      const at = new Date().toISOString()
      const saved = await save({ id: draftId, number: '', title, description, benefit, location: text('location'), resources: text('resources'),
        ...(!cloud && {executor:text('executor')}), estimate:text('estimate'), category, problem: text('context'), members: form.has('participate') ? [person.id] : [],
        materials, author: person.name, authorId: person.id, createdAt: at, status: 'submitted', supporters: [],
        solutions: [{ id: makeId(), kind: 'author', author: person.name, description, createdAt: at }],
        history: [{ status: 'submitted', at, actor: person.name, note: 'Предложена самостоятельная идея.' }] })
      if (saved) forgetDraft()
    } catch (e) { setIssue(e instanceof Error ? e.message : 'Не удалось сохранить идею.') }
    finally { submitting.current = false; setBusy(false) }
  }
  return <dialog ref={dialog} className={'idea-form-dialog' + (closing ? ' closing' : '')} onCancel={e=>{e.preventDefault();requestClose()}} aria-labelledby="idea-heading">
    <header><div><small>{cloud?tr("Кампус"):tr("Демо-кампус")} · {person.name}</small><h2 id="idea-heading" tabIndex={-1}>{tr("Предложить идею")}</h2></div><button className="round-action" disabled={busy} onClick={requestClose} aria-label={tr("Закрыть")}><X/></button></header>
    <form className="idea-form" onSubmit={submit} onChange={e=>remember(e.currentTarget)} aria-busy={busy}>
      <div className="idea-fields">
      {!!Object.keys(draft).length && <p className="draft-note">{tr("Текст черновика восстановлен. ")}{attachments.length ? tr("Сохранённые вложения доступны в материалах.") : tr("Если файлы ещё не сохранены, выберите их снова.")}</p>}
      <fieldset><legend>{tr("Об идее")}</legend><label>{tr("Название идеи")}<input name="title" defaultValue={draft.title || ''} placeholder={tr("Краткое название предложения")} required maxLength={100} onChange={e=>setQuery(e.target.value)}/></label>
      {!!similar.length && <aside>{tr("Похожие идеи: ")}{similar.map(i=>i.title).join(', ')}</aside>}
      <div className="form-pair"><label>{tr("Категория")}<select name="category" required defaultValue={draft.category || ""} onChange={e=>setOwnCategory(e.target.value==='Другое')}><option value="" disabled>{tr("Выберите направление")}</option>{categories.map(c=><option key={c} value={c}>{tr(c)}</option>)}</select></label>
      <label><span className="field-caption">{tr("Место ")}<small>{tr("по желанию")}</small></span><input name="location" defaultValue={draft.location || ''} placeholder={tr("Пространство или онлайн")} maxLength={160}/></label></div>
      {ownCategory && <label>{tr("Своё направление")}<input name="customCategory" defaultValue={draft.customCategory || ''} maxLength={70} placeholder={tr("Как вы назвали бы эту категорию?")}/></label>}
      <label>{tr("Что предлагаете?")}<textarea name="description" defaultValue={draft.description || ''} required maxLength={1800} placeholder={tr("Как это будет работать?")}/></label>
      <label>{tr("Польза для студентов")}<textarea name="benefit" defaultValue={draft.benefit || ''} required={cloud} maxLength={800} placeholder={tr("Кому пригодится идея и почему?")}/></label>
      </fieldset><fieldset><legend>{tr("Реализация")}</legend><label><span className="field-caption">{tr("Предварительный бюджет, ₸ ")}<small>{tr("по желанию")}</small></span><input type="number" name="estimate" defaultValue={draft.estimate || ''} min="0" step="0.01" placeholder={tr("Оценка автора")}/></label>
      <details><summary>{tr("Ресурсы, контекст и материалы ")}<small>{tr("по желанию")}</small></summary>
        <label>{tr("Какие ресурсы пригодятся?")}<input name="resources" defaultValue={draft.resources || ''} maxLength={500} placeholder={tr("Например, проектор и аудитория")}/></label>
        {!cloud && <label>{tr("Возможный исполнитель")}<input name="executor" defaultValue={draft.executor} maxLength={160}/></label>}
        <label>{tr("Контекст идеи")}<textarea name="context" defaultValue={draft.context || ''} maxLength={700}/></label>
        {attachments.length>0 && <div className="attached-list"><small>{tr("Сохранённые файлы. Новый выбор заменит этот список.")}</small>{attachments.map((m,i)=><div key={i}><span>{m.name}</span><button type="button" className="text-action" aria-label={'Убрать '+m.name} onClick={()=>{dirty.current=true;setAttachments(list=>list.filter((_,index)=>index!==i))}}>{tr("Убрать")}</button></div>)}</div>}
        <label>{tr("Изображения или PDF")}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" name="materials" multiple onChange={e=>setChosen(Array.from(e.target.files || []))}/><small>{tr("До 3 файлов, суммарно до 1 МБ. ")}{cloud?tr("После подачи доступны участникам с доступом к досье."):tr("Хранятся в этом браузере.")}</small></label>
        <MaterialStrip files={chosen.length?preview:attachments.filter(f=>f.image)} localFiles/>
      </details>
      <label className="join-checkbox"><input type="checkbox" name="participate" defaultChecked={!!draft.participate}/>{tr("Хочу участвовать в реализации")}</label></fieldset>
      {(issue || error) && <p role="alert" ref={errorMessage} tabIndex={-1}>{tr(issue || error)}</p>}
      </div>
      <div className="draft-save"><button type="button" className="text-action" disabled={busy} onClick={async e=>{const form=e.currentTarget.form;if (!form || submitting.current) return;submitting.current=true;setBusy(true);try {if(await keepDraft(draftId,textFields(form),await materialsFor(new FormData(form)))) {forgetDraft();close()}} catch(e){setIssue(e instanceof Error?e.message:'Не удалось сохранить вложения.')} finally {submitting.current=false;setBusy(false)}}}>{tr("Сохранить черновик")}</button><small>{cloud?tr("Черновик и материалы доступны в вашем аккаунте."):tr("Текст и выбранные файлы остаются в этом браузере.")}</small></div>
      <div className="proposal-proof"><button type="button" aria-expanded={!!proof} className="secondary-button" onClick={e=>{const form=e.currentTarget.form;if(form && form.reportValidity())setProof(proof?null:textFields(form))}}>{tr("Предпросмотр")}</button>{proof && <article><small>{tr(proof.customCategory || proof.category)} · {person.name}</small><h3>{proof.title}</h3><p>{proof.description}</p>{[proof.benefit,proof.resources,proof.location,proof.context].filter(Boolean).map((s,n)=><p key={n}>{s}</p>)}{proof.estimate && <p>{tr("Оценка автора")} · {proof.estimate} ₸</p>}</article>}</div>
      <footer><small>{tr("Идея сразу появится в каталоге вашего кампуса.")}</small><button disabled={busy} className="action-dark">{busy ? tr("Сохранение…") : tr("Опубликовать идею")}</button></footer>
    </form>
  </dialog>
}
