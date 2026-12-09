import { useId } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { RoleMark } from './RoleArtwork'
import { t } from '../language'
import type { View } from '../types'

type Step = {label:string; hint:string; target:View}
const steps = {
  guest: [
    {label:'Изучить кампус', hint:'Узнайте, какие идеи развиваются в университете.', target:'campus'},
    {label:'Посмотреть результаты', hint:'Прочитайте, что дали завершённые проекты.', target:'library'},
  ],
  student: [
    {label:'Найти идею', hint:'Выберите предложение, которое хотите поддержать.', target:'feed'},
    {label:'Посмотреть пилоты', hint:'Узнайте, где можно поучаствовать в испытаниях.', target:'inProgress'},
  ],
  admin: [
    {label:'Рассмотреть идеи', hint:'Откройте досье из очереди и выберите следующий шаг.', target:'reviewQueue'},
    {label:'Проверить пилоты', hint:'Сверьте планы испытаний и критерии успеха.', target:'lab'},
  ],
  business: [
    {label:'Выбрать запрос', hint:'Посмотрите, какие ресурсы нужны командам.', target:'requests'},
    {label:'Проверить предложения', hint:'Здесь видны ответы университета на вашу поддержку.', target:'offers'},
  ],
} satisfies Record<string,Step[]>

export function FirstSteps({audience,go}:{audience:keyof typeof steps; go:(view:View)=>void}) {
  const id=useId()
  return <details className="first-steps" open={audience==='student' || audience==='guest'}>
    <summary><RoleMark audience={audience}/><span>{t('С чего начать')}</span><ChevronDown size={14} aria-hidden="true"/></summary>
    <div className="first-steps-links">{steps[audience].map((step,index)=>
      <button key={step.target} type="button" aria-labelledby={id+index} aria-describedby={id+'hint'+index} onClick={()=>go(step.target)}>
        <strong id={id+index}>{t(step.label)} <ArrowUpRight size={14} aria-hidden="true"/></strong>
        <span id={id+'hint'+index}>{t(step.hint)}</span>
      </button>)}</div><button className="inline-link guide-entry" onClick={()=>go("about")}>{t("О KAMPACT")} ↗</button>
  </details>
}
