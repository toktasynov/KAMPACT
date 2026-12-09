import {t as tr} from '../language'
import { MaterialStrip } from './MaterialStrip'
import { cloud } from '../runtime'
import { ArrowUpRight, CircleDot } from 'lucide-react'
import { dateLabel, formatBudget } from '../format'
import { proposal } from '../features/initiatives/ideas'
import { FolderTab } from './FolderTab'
import { VoteProgress } from './VoteProgress'
import { campusNames, phase } from '../initiativeWorkflow'
import type { Initiative } from '../types'

export function ProjectFile({ item,next }: { item: Initiative;next?:{label:string;run:()=>void} }) {
  const pilot = item.pilot
  const selected = item.solutions.find(solution => solution.id === pilot?.solutionId)
  return <article className="project-file">
    <header className="file-bar"><FolderTab number={item.number}/><span>{cloud?tr("Кампус"):tr("Демо-кампус")} {tr(campusNames[item.campus ?? 'north'] || item.campus || '')}</span></header>
    <div className="file-layout"><div className="file-copy">
      <small>{[tr(item.category),item.location].filter(Boolean).join(' · ')}</small>
      {item.samplePilot && <p className="example-label">{tr('Пример инициативы')}</p>}
      {!item.samplePilot && <p className="byline">{item.author && item.author+' · '}{dateLabel(item.createdAt)}</p>}
      <p className="proposal">{proposal(item)}</p>
      {item.estimate && <p><b>{tr("Предварительный бюджет автора.")}</b> {formatBudget(item.estimate)}</p>}
      {item.reviewOwner && <p><b>{tr("Рассмотрение.")}</b> {item.reviewOwner} {item.reviewDue && tr(" · до ") + dateLabel(item.reviewDue)}</p>}
      {item.benefit && <p><b>{tr("Польза для студентов.")}</b> {item.benefit}</p>}
      {item.samplePilot && <p><b>{tr('Пробный запуск')}. </b>{item.samplePilot}</p>}
      {item.executor && <p><b>{tr("Возможный исполнитель")}</b> · {item.executor}</p>}
      {item.resources && <p><b>{tr("Ресурсы.")}</b> {item.resources}</p>}
      {item.problem && item.problem !== proposal(item) && <p><b>{tr("Контекст.")}</b> {item.problem}</p>}
      {!!item.materials?.length && <MaterialStrip files={item.materials}/> }
    </div>
    <aside className="file-summary"><small className="overline"><CircleDot size={16}/>{tr(" Текущий этап")}</small><strong className="file-status">{tr(phase(item))}</strong>
      {['submitted','review'].includes(item.status) && <VoteProgress item={item}/>}
      {next && <button className="file-next inline-link" onClick={next.run}>{tr(next.label)}<ArrowUpRight size={14} aria-hidden="true"/></button>}
    </aside>
        {item.implementation && <dl className="file-facts"><dt>{tr("Ответственный")}</dt><dd>{item.implementation.owner}</dd><dt>{tr("Ресурсы")}</dt><dd>{item.implementation.resources}</dd><dt>{tr("Фактические расходы, ₸")}</dt><dd>{formatBudget(item.implementation.cost)}</dd></dl>}
        {!pilot && item.decisionNote && <p><b>{tr("Обоснование решения")}</b> · {item.decisionNote}</p>}{item.reviewHold && item.status==="review" && <p>{item.reviewHold}</p>}
        {pilot && <dl className="file-facts">
          <dt>{item.status === 'review' ? tr("План пилота") : tr("Ответственный")}</dt><dd>{pilot.owner}</dd>
          {selected && <><dt>{tr("Решение")}</dt><dd>{selected.description}</dd></>}
          <dt>{item.status==='review' ? tr("Оценка университета") : tr("Согласованные ресурсы и бюджет")}</dt><dd>{[pilot.resources, pilot.budget && formatBudget(pilot.budget)].filter(Boolean).join(' · ')}</dd>
          {pilot.startDate && <><dt>{tr("Начало испытания")}</dt><dd>{dateLabel(pilot.startDate)}</dd></>}{pilot.place && <><dt>{tr("Место испытания")}</dt><dd>{pilot.place}</dd></>}
          <dt>{tr("Срок")}</dt><dd>{dateLabel(pilot.dueDate)}</dd>
          <dt>{tr("Метрика")}</dt><dd>{pilot.metric}</dd>
          {pilot.baseline != null && <><dt>{tr("Исходное / цель")}</dt><dd>{pilot.baseline} / {pilot.target} {pilot.unit}</dd></>}
          {!cloud && pilot.result!=null && ([['Повторные посещения',pilot.repeats],['Удовлетворённость, %',pilot.satisfaction],['Фактические расходы, ₸',pilot.spent]] as const).map(([label,value])=><div key={label}><dt>{tr(label)}</dt><dd>{value??tr("Не измерялось")}</dd></div>)}
        </dl>}

    </div>
  </article>
}

