import {useState} from 'react'
import {DemandAnalysis, ImpactCompare} from '../../components/ImpactEvidence'
import {cloud} from '../../runtime'
import {formatBudget} from '../../format'
import {t as tr} from '../../language'
import type { Initiative } from '../../types'
import { Wallet, Lightbulb, CheckCheck } from 'lucide-react'
import { campusAnalytics } from './campusAnalytics'
function Distribution({ title, counts }: { title: string; counts: Record<string, number> }) {
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1])
  return (
    <section className="panel distribution">
      <h2>{title}</h2>
      {rows.map(([label, n]) => (
        <div key={label}>
          <span>{tr(label)}</span>
          <b>{n}</b>
          <div className="vote-track" aria-hidden="true">
            <span style={{ width: (100 * n) / rows[0][1] + '%' }} />
          </div>
        </div>
      ))}
      {!rows.length && <p>{tr("Данных пока нет.")}</p>}
    </section>
  )
}
export function Analytics({ items }: { items: Initiative[] }) {
  const data = campusAnalytics(items)
  const [id,setId]=useState('')
  const current=items.find(i=>i.id===id) || items.find(i=>i.status==='decision') || items[0]
  return (
    <div className="personal-stack">
      <div className="analytics-metrics">
        <div>
          <Lightbulb />
          <small>{tr("Опубликовано")}</small>
          <strong>{data.published}</strong>
        </div>
        <div>
          <CheckCheck />
          <small>{tr("Внедрено")}</small>
          <strong>{data.implemented}</strong>
        </div>
        <div>
          <Wallet />
          <small>{tr("Согласованный бюджет")}</small>
          <strong>{data.budget.toLocaleString('ru-RU')} ₸</strong>
          <small>{tr("Учтено планов · ")}{data.budgetCount}</small>
        </div>
      </div>
      {current && <section className="evidence-desk"><label>{tr("Досье для анализа")}<select value={current.id} onChange={e=>setId(e.target.value)}>{items.map(i=><option key={i.id} value={i.id}>KP-{i.number} · {i.title}</option>)}</select></label><div className="evidence-pair"><DemandAnalysis item={current} local={!cloud}/>{current.pilot && <ImpactCompare pilot={current.pilot} decision={current.decisionNote}/>}</div><dl className="operation-facts">{[[tr("Оценка автора"),current.estimate],[tr("Плановый бюджет"),current.pilot?.budget],[tr("Фактические расходы, ₸"),current.pilot?.spent?.toString() ?? current.implementation?.cost]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value?formatBudget(value):"—"}</dd></div>)}{(current.pilot?.resources || current.implementation?.resources) && <div><dt>{tr("Ресурсы")}</dt><dd>{current.pilot?.resources || current.implementation?.resources}</dd></div>}</dl></section>}
      <div className="chart-pair">
        <Distribution title={tr("Этапы инициатив")} counts={data.phases} />
        <Distribution title={tr("Направления публикаций")} counts={data.categories} />
      </div>
      <section className="panel">
        <h2>{tr("Время рассмотрения")}</h2>
        {data.days === null ? (
          <p>{tr("Пока нет записей с датами передачи на рассмотрение и решения.")}</p>
        ) : (
          <p>
            {data.days.toLocaleString('ru-RU', { maximumFractionDigits: 1 })}{tr(" дн. в среднем от передачи на рассмотрение до согласования пилота или закрытия. Учтено инициатив · ")}{data.samples}.
          </p>
        )}
      </section>
    </div>
  )
}
