import { MaterialStrip } from '../../components/MaterialStrip'
import {historyText,t as tr} from '../../language'
import { Bell, Bookmark, Check, FilePenLine, Wallet, X } from 'lucide-react'
import { phase, statusLabels, type Person } from '../../initiativeWorkflow'
import type { Initiative } from '../../types'
import { dateLabel, formatBudget, voteCount } from '../../format'
import { notifications, type Draft } from './personalData'

export function SaveButton({ saved, change }: { saved: boolean; change: () => void }) {
  return (
    <button className="save-idea secondary-button" aria-pressed={saved} onClick={change}>
      <Bookmark size={16} />
      {saved ? tr("Сохранено") : tr("Сохранить")}
    </button>
  )
}
export function Inbox({
  entries,
  read,
  mark,
  open,
}: {
  entries: ReturnType<typeof notifications>
  read: string[]
  mark: (ids: string[]) => void
  open: (id: string) => void
}) {
  const unread = entries.filter((n) => !read.includes(n.id))
  return (
    <section className="panel inbox">
      <header className="list-heading">
        <h2>{tr("Входящие · ")}{unread.length}{tr(" новых")}</h2>
        {unread.length > 0 && (
          <button className="secondary-button" onClick={() => mark(unread.map((n) => n.id))}>
            <Check size={16} />{tr(" Прочитать все ")}</button>
        )}
      </header>
      {entries.map(({ id, idea, event }) => (
        <article key={id} className="inbox-row" data-unread={!read.includes(id)}>
          <Bell size={18} />
          <div>
            <small>
              {dateLabel(event.at)} · {tr(event.stage || statusLabels[event.status])}
            </small>
            <h3>
              <button
                onClick={() => {
                  mark([id])
                  open(idea.id)
                }}
              >
                {idea.title}
              </button>
            </h3>
            <p>{historyText(event)}</p>
          </div>
          {!read.includes(id) && (
            <button className="secondary-button" onClick={() => mark([id])}>{tr(" Отметить прочитанным ")}</button>
          )}
        </article>
      ))}
      {!entries.length && <p>{tr("Здесь появятся события ваших проектов и идей, которые вы поддержали.")}</p>}
    </section>
  )
}
export function MyIdeas({
  items,
  person,
  drafts,
  open,
  remove,
}: {
  items: Initiative[]
  person: Person
  drafts: Draft[]
  open: (s: string) => void
  remove: (id: string) => void
}) {
  const mine = items.filter((i) => i.authorId === person.id)
  if(!mine.length && !drafts.length)return <section className="panel personal-entry"><FilePenLine size={22}/><h2>{tr("Первая идея")}</h2><p>{tr("Начните с предложения. Можно сохранить черновик и вернуться к нему позже.")}</p><button className="action-dark" onClick={()=>open("new")}>{tr("Предложить идею")}</button></section>
  return (
    <div className="personal-stack">
      <section className="panel">
        <h2>{tr("Черновики · ")}{drafts.length}</h2>
        {drafts.map((d) => (
          <div className="draft-row" key={d.id}>
            <FilePenLine size={20} />
            <button className="text-action" onClick={() => open('new?draft=' + encodeURIComponent(d.id))}>
              {d.fields.title || tr("Без названия")}
            </button>
            <small>{dateLabel(d.at)}</small>
            <button
              className="round-action"
              aria-label={'Удалить черновик ' + (d.fields.title || 'Без названия')}
              onClick={() => remove(d.id)}
            >
              <X size={17} />
            </button>
          </div>
        ))}
        {!drafts.length && <p>{tr("Здесь появятся идеи, сохранённые как черновик.")}</p>}
      </section>
      {[
        [false, 'До публикации'],
        [true, 'Опубликованные идеи'],
      ].map(([published, label]) => (
        <section key={String(label)} className="panel">
          <h2>{tr(String(label))}</h2>
          {mine
            .filter((i) => !!i.published === published)
            .map((i) => {
              const reply = i.history
                .slice()
                .reverse()
                .find((e) => e.stage === 'Ответ университета')
              return (
                <article className="own-idea" key={i.id}>
                  <small>
                    KP-{i.number} · {tr(phase(i))}
                  </small>
                  <h3>
                    <button onClick={() => open(i.id)}>{i.title}</button>
                  </h3>
                  <p>
                    {voteCount(i.supporters.length)}
                    {i.estimate && (
                      <>
                        {' '}
                        · <Wallet size={14} /> {formatBudget(i.estimate)}
                      </>
                    )}
                  </p>
                  {reply && (
                    <p>
                      <b>{tr("Ответ университета")}</b> · {reply.note}
                    </p>
                  )}
                  <details>
                    <summary>{tr("История развития")}</summary>
                    {i.history.map((e, n) => (
                      <p key={n}>
                        {dateLabel(e.at)} · {e.note}
                      </p>
                    ))}
                  </details>
                  {!!i.materials?.length && <MaterialStrip files={i.materials}/>}
                  <button className="text-action" onClick={() => open(i.id)}>{tr(" Открыть досье ")}</button>
                </article>
              )
            })}
          {!mine.some((i) => !!i.published === published) && <p>{tr("Идей в этом разделе пока нет.")}</p>}
        </section>
      ))}
    </div>
  )
}
