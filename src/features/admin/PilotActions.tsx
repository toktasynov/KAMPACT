import {t as tr} from '../../language'
import {cloud} from '../../runtime'
import {useState,type FormEvent}  from 'react'
import { type Action } from '../../initiativeWorkflow'
import type { Initiative, PilotDecision } from '../../types'

type Props = { item: Initiative; act: (action: Action) => Promise<boolean> }
export function PilotActions({ item, act }: Props) {
  const [choice,setChoice]=useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    const numeric=(key:string)=>value(key)===''?undefined:Number(value(key))
    if (item.status === 'implemented') {
      void act({ type: 'scale', note: value('note') })
    } else if (value('operation') === 'moderate') {
      if(value('choice')==='direct'){void act({type:'direct',note:value('note'),owner:value('owner'),resources:value('resources'),cost:value('cost')});return}
      void act({type:value('choice') as 'publish'|'decline'|'pause'|'resume'|'clarify',note:value('note')})
    } else if (item.status === 'review') {
      const draft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft'
      void act({ type: draft ? 'draft' : 'approve', pilot: {
        ...(!cloud && {startDate:value('startDate'),place:value('place'),capacity:numeric('capacity')}),
        solutionId: value('solution'), owner: value('owner'), resources: value('resources'), budget: value('budget'),
        dueDate: value('dueDate'), metric: value('metric'), unit: value('unit'), baseline: value('baseline') ? Number(value('baseline')) : undefined,
        target: value('target') ? Number(value('target')) : undefined, observation: '',
      } })
    } else if (item.status === 'pilot') {
      void act({ type: 'measure', result: Number(value('result')), ...(!cloud && {attendance:numeric('attendance'),repeats:numeric('repeats'),spent:numeric('spent'),satisfaction:numeric('satisfaction')}), observation: value('observation') })
    } else if (item.status === 'decision') {
      void act({ type: 'decide', decision: value('decision') as PilotDecision, note: value('note') })
    }
  }
  const p = item.pilot
  return <section className="admin-actions" key={item.status}>
    {['submitted', 'review'].includes(item.status) && <form className="admin-form" onSubmit={submit}>
      <h3>{tr("Рассмотрение")}</h3><input type="hidden" name="operation" value="moderate"/>
      <label>{tr("Действие")}<select name="choice" required defaultValue="" onChange={e=>setChoice(e.target.value)}><option value="" disabled>{tr("Выберите действие")}</option>{item.status === 'submitted' && <option value="publish">{tr("Одобрить публикацию")}</option>}{!cloud && item.status==='review' && <>{!item.reviewHold && <option value="direct">{tr("Внедрить без эксперимента")}</option>}<option value="clarify">{tr("Запросить уточнение")}</option><option value={item.reviewHold?"resume":"pause"}>{tr(item.reviewHold?"Возобновить рассмотрение":"Приостановить")}</option></>}<option value="decline">{tr("Закрыть с объяснением")}</option></select></label>
      {choice==='direct' && <><label>{tr("Ответственный")}<input name="owner" required defaultValue={item.reviewOwner}/></label><label>{tr("Ресурсы")}<input name="resources" required defaultValue={item.resources}/></label><label>{tr("Фактические расходы, ₸")}<input name="cost" type="number" min="0" step="0.01" required/></label></>}
      <label>{tr(choice==='direct'?'Что внедрено и какой результат получен?':'Публичное пояснение')}<textarea name="note" required/></label><button className="primary-button">{tr("Сохранить решение")}</button>
    </form>}
    {item.status === 'review' && (item.solutions.length ? <form className="admin-form" onSubmit={submit}>
      <h3>{tr("Оценка и согласование пилота")}</h3>
      <label>{tr("Выбранное решение")}<select name="solution" defaultValue={p?.solutionId}>{item.solutions.map(s => <option key={s.id} value={s.id}>{s.description}</option>)}</select></label>
      <label>{tr("Ответственный")}<input required name="owner" defaultValue={p?.owner}/></label>
      <label>{tr("Ресурсы")}<input required name="resources" defaultValue={p?.resources}/></label>
      <label>{tr("Бюджет университета, ₸")}<input required name="budget" placeholder={tr("Например, 15 000")} defaultValue={p?.budget}/></label>
      {!cloud && <><label>{tr("Начало испытания")}<input name="startDate" type="date" required defaultValue={p?.startDate}/></label><label>{tr("Место испытания")}<input name="place" required defaultValue={p?.place || item.location}/></label><label>{tr("Лимит мест (по желанию)")}<input name="capacity" type="number" min="1" defaultValue={p?.capacity}/></label></>}
      <label>{tr("Срок")}<input required type="date" name="dueDate" defaultValue={p?.dueDate}/></label>
      <label>{tr("Метрика и способ измерения")}<input required name="metric" defaultValue={p?.metric}/></label>
      <label>{tr("Единица измерения")}<input required name="unit" defaultValue={p?.unit}/></label>
      <label>{tr("Исходное значение")}<input required type="number" step="any" name="baseline" defaultValue={p?.baseline}/></label>
      <label>{tr("Цель")}<input required type="number" step="any" name="target" defaultValue={p?.target}/></label>
      <button formNoValidate value="draft" className="secondary-button">{tr("Сохранить план")}</button>
      <button className="primary-button">{tr("Согласовать пилот")}</button>
    </form> : <p>{tr("Для согласования пилота нужно предложение решения.")}</p>)}
    {item.status === 'pilot' && <form className="admin-form" onSubmit={submit}>
      <h3>{tr("Измерение пилота")}</h3><label>{tr("Фактический результат ")}{p?.unit}<input name="result" type="number" step="any" required/></label>
      {!cloud && <>{([['attendance','Фактические участники'],['repeats','Повторные посещения'],['satisfaction','Удовлетворённость, %'],['spent','Фактические расходы, ₸']] as const).map(([name,label])=><label key={name}>{tr(label)}<input type="number" name={name} min="0" step={name==='spent'||name==='satisfaction'?'0.01':'1'} max={name==='satisfaction'?100:undefined} placeholder={tr("Не измерялось")}/></label>)}</>}
      <label>{tr("Наблюдение и полученный опыт")}<textarea name="observation" required/></label>
      <button className="primary-button">{tr("Записать результат")}</button>
    </form>}
    {item.status === 'decision' && <form className="admin-form" onSubmit={submit}>
      <h3>{tr("Итоговое решение")}</h3><label>{tr("Решение")}<select name="decision"><option value="implement">{tr("Внедрить")}</option><option value="refine">{tr("Доработать")}</option><option value="close">{tr("Закрыть")}</option></select></label>
      <label>{tr("Обоснование")}<textarea required name="note"/></label><button className="primary-button">{tr("Зафиксировать решение")}</button>
    </form>}
    {item.status === 'review' && <form className="workspace-form" onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);void act({type:'assign',owner:String(f.get('owner')),due:String(f.get('due'))})
    }}><h3>{tr("Ответ университета")}</h3><label>{tr("Ответственный за рассмотрение")}<input name="owner" required defaultValue={item.reviewOwner}/></label>
      <label>{tr("Срок ответа")}<input name="due" required type="date" defaultValue={item.reviewDue}/></label><button className="secondary-button">{tr("Назначить рассмотрение")}</button></form>}
    {(item.status === 'pilot' || (item.status === 'review')) && <form className="workspace-form" onSubmit={e=>{
      e.preventDefault();void act({type:'seek',need:String(new FormData(e.currentTarget).get('need'))})
    }}><label>{tr("Какая помощь нужна от бизнеса?")}<textarea name="need" required defaultValue={item.partnerNeed}/></label><button className="secondary-button">{tr("Открыть запрос партнёрам")}</button></form>}
    {item.offers?.map(o=><div className="panel" key={o.id}><b>{o.kind} · {o.state}</b><p>{o.description}</p>{o.state === 'Предложено' && <>
      <button className="secondary-button" onClick={()=>void act({type:'answer',id:o.id,accept:true})}>{tr("Согласовать участие")}</button>
      <button className="secondary-button" onClick={()=>void act({type:'answer',id:o.id,accept:false})}>{tr("Отклонить предложение")}</button></>}</div>)}
    {item.status === 'implemented' && <form className="admin-form" onSubmit={submit}>
      <label>{tr("Где и как расширить проект?")}<textarea name="note" required/></label>
      <button className="primary-button">{tr("Начать масштабирование")}</button>
    </form>}
  </section>
}
