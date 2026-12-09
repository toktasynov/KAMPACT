import {cloud} from '../../runtime'
import {t as tr} from '../../language'
import { inReview, type Action } from '../../initiativeWorkflow'
import type { Initiative } from '../../types'
import { proposal } from './ideas'

export function AuthorEdit({item,act}:{item:Initiative;act:(a:Action)=>Promise<boolean>}) {
  const locked = item.status === 'review' && inReview(item)
  return <details className="panel"><summary>{tr("Редактировать мою идею")}</summary>
    <form className="workspace-form" onSubmit={async e=>{
      e.preventDefault()
      const form=e.currentTarget, data=new FormData(form)
      const value=(key:string)=>String(data.get(key)??'').trim()
      if(await act({type:'edit', fields:{title:value('title'),category:value('category'),description:value('description'),benefit:value('benefit'),resources:value('resources'),...(!cloud && {executor:value('executor')}),estimate:value('estimate'),location:value('location')}}))
        form.closest('details')?.removeAttribute('open')
    }}>
      <p>{locked ? tr("Университет рассматривает поданную концепцию. Можно уточнить место, ресурсы и бюджет.") : tr("При изменении концепции, пользы или категории опубликованная идея собирает голоса заново. Ресурсы и оценку бюджета можно уточнять с сохранением голосов.")}</p>
      <label>{tr("Название")}<input readOnly={locked} required={!locked} name="title" maxLength={100} defaultValue={item.title}/></label>
      <label>{tr("Категория")}<input readOnly={locked} required={!locked} name="category" maxLength={80} defaultValue={item.category}/></label>
      <label>{tr("Предложение")}<textarea readOnly={locked} required={!locked} name="description" maxLength={1800} defaultValue={proposal(item)}/></label>
      <label>{tr("Польза")}<textarea readOnly={locked} name="benefit" maxLength={800} defaultValue={item.benefit}/></label>
      <label>{tr("Место")}<input name="location" maxLength={160} defaultValue={item.location}/></label>
      {!cloud && <label>{tr("Возможный исполнитель")}<input name="executor" maxLength={160} defaultValue={item.executor}/></label>}
      <label>{tr("Ресурсы")}<input name="resources" maxLength={500} defaultValue={item.resources}/></label>
      <label>{tr("Предварительная стоимость, ₸")}<input type="number" min="0" step="0.01" name="estimate" defaultValue={item.estimate}/></label>
      <button className="action-dark">{tr("Сохранить изменения")}</button>
    </form>
  </details>
}
