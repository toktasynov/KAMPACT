import {campusNames,statusLabels} from '../initiativeWorkflow'
import {t} from '../language'
import type {GlobalCase} from '../storage'
export function PracticeRoute({practice}:{practice:GlobalCase}) {
  const campus=(id:string)=>t(campusNames[id] || id)
  const branches=practice.adaptations || []
  return <section className="practice-route"><h3>{t('Путь практики')}</h3>
    <div className="route-origin"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>
      <div><b>{campus(practice.campus || 'north')}</b><small>{t('Исходная практика')}</small></div></div>
    {branches.length>0 ? <ul>{branches.map((a,index)=><li key={a.campus+index}><svg viewBox="0 0 42 40" preserveAspectRatio="none" aria-hidden="true"><path className="route-branch" d={'M12 0 V13 Q12 20 19 20 H39'+(index+1<branches.length?' M12 13 V40':'')} fill="none" stroke="currentColor"/><circle cx="39" cy="20" r="2" fill="currentColor"/></svg><div><b>{campus(a.campus)}</b><small>{t(statusLabels[a.status])}</small></div></li>)}</ul> : <p>{t('Пока нет доступных записей об адаптации.')}</p>}
  </section>
}
