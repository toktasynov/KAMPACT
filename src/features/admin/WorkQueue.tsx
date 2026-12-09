import {t as tr} from '../../language'
import { useState } from 'react'
import { ArrowUpRight, Search } from 'lucide-react'
import { phase } from '../../initiativeWorkflow'
import type { Initiative, View } from '../../types'
import { dateLabel, formatBudget } from '../../format'
import { searchIdeas } from '../personal/personalData'

export function queueItems(view: View, items: Initiative[]) {
  switch (view) {
    case 'moderation':
      return items.filter((i) => ['submitted','review'].includes(i.status))
    case 'reviewQueue':
      return items.filter((i) => i.status === 'review')
    case 'active':
      return items.filter((i) => ['pilot', 'decision'].includes(i.status))
    case 'resources':
      return items.filter(
        (i) => i.partnerNeed || i.status === 'pilot' || (i.status === 'review'),
      )
    case 'agreements':
      return items.filter((i) => i.offers?.length)
    default:
      return items.filter(
        (i) =>
          i.pilot ||
          i.status === 'pilot' ||
          i.status === 'decision' ||
          (i.status === 'review'),
      )
  }
}
export function WorkQueue({
  view,
  items,
  open,
}: {
  view: View
  items: Initiative[]
  open: (id: string) => void
}) {
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState(''),
    [stage, setStage] = useState('')
  const rows = queueItems(view, items)
  const visible = searchIdeas(rows, { search, category, stage, since: '', order: 'new' })
  return (
    <section className="panel work-queue">
      <div className="queue-filters">
        <label className="idea-search">
          <Search size={16} />
          <input
            aria-label={tr("Поиск в очереди")}
            placeholder={tr("Название или номер проекта")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label={tr("Направление очереди")}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">{tr("Все направления")}</option>
          {[...new Set(rows.map((i) => i.category))].map((c) => (
            <option key={c} value={c}>{tr(c)}</option>
          ))}
        </select>
        <select aria-label={tr("Этап очереди")} value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">{tr("Все этапы")}</option>
          {[...new Set(rows.map(phase))].map((c) => (
            <option key={c} value={c}>{tr(c)}</option>
          ))}
        </select>
      </div>
      {visible.length ? (
        <div className="table-port" tabIndex={0} role="region" aria-label={tr("Таблица инициатив")}>
          <table>
            <thead>
              <tr>
                <th>{tr("Инициатива")}</th>
                <th>{tr("Этап и ответственный")}</th>
                <th>
                  {view === 'agreements'
                    ? tr("Предложения")
                    : view === 'resources'
                      ? tr("Запрос ресурсов")
                      : tr("Бюджет")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((i) => (
                <tr key={i.id}>
                  <td>
                    <small>
                      KP-{i.number} · {tr(i.category)}
                    </small>
                    <button className="table-link" onClick={() => open(i.id + '?tab=manage')}>
                      {i.title}
                      <ArrowUpRight size={15} />
                    </button>
                  </td>
                  <td data-label={tr("Этап и ответственный")}>
                    {tr(phase(i))}
                    <small>
                      {i.reviewOwner || i.pilot?.owner}
                      {i.reviewDue && ' · ' + dateLabel(i.reviewDue)}
                    </small>
                  </td>
                  <td data-label={tr(view==='agreements' ? 'Предложения' : view==='resources' ? 'Запрос ресурсов' : 'Бюджет')}>
                    {view === 'agreements' ? (
                      i.offers?.map((o) => (
                        <small key={o.id}>
                          {o.kind} · {o.state}
                        </small>
                      ))
                    ) : view === 'resources' ? (
                      i.partnerNeed || tr("Можно открыть запрос")
                    ) : (
                      <>
                        {i.estimate && <small>{tr("Автор · ")}{formatBudget(i.estimate)}</small>}
                        {i.pilot?.budget && <small>{tr("Пилот · ")}{formatBudget(i.pilot.budget)}</small>}
                        {!i.estimate && !i.pilot?.budget && tr("Не указан")}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="result-empty">
          {rows.length ? tr("По этим условиям ничего не найдено.") : tr("Здесь пока нет инициатив на этом этапе.")}
        </p>
      )}
    </section>
  )
}
