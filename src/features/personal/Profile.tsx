import {historyText,t as tr} from '../../language'
import { cloud } from '../../runtime'
import { campusNames, phase, statusLabels, type Person } from '../../initiativeWorkflow'
import type { Initiative } from '../../types'
import { dateLabel } from '../../format'
export function Profile({
  items,
  person,
  open,
}: {
  items: Initiative[]
  person: Person
  open: (id: string) => void
}) {
  const own = items.filter((i) => i.authorId === person.id)
  const backed = items.filter((i) => i.supporters.includes(person.id))
  const teams = items.filter((i) => i.members?.includes(person.id))
  const contributions = items.flatMap((i) =>
    i.solutions.filter((s) => s.kind !== 'author' && s.authorId === person.id).map((s) => ({ i, s })),
  )
  const history = items
    .flatMap((i) => i.history.map((event, index) => ({ i, event, index })))
    .filter((x) => x.event.actorId === person.id)
    .sort((a, b) => b.event.at.localeCompare(a.event.at) || b.index - a.index)
  return (
    <div className="personal-stack">
      <section className="panel profile-id">
        <span className="avatar">{person.name[0]}</span>
        <div>
          <h2>{person.name}</h2>
          {person.admission==='open'
            ? <p>{tr("Участник открытого кампуса")}{person.university && <> · {tr("Университет по анкете")}: {person.university}</>}</p>
            : <p>{tr("Студент · ")}{cloud?tr("Университет"):tr("Демо-университет")} «{tr(campusNames[person.campus] || person.campus)}»</p>}
        </div>
      </section>
      <section className="impact-evidence my-impact"><header><small>My Impact</small><h2>{tr('Мой вклад')}</h2></header>
        {([
          ['Мои идеи',own],['Поддержанные идеи',backed],['В командах',teams],
          ['Запись на испытания',items.filter(i=>i.registrations?.includes(person.id))],
          ['Мои отзывы',items.filter(i=>i.evaluations && Object.prototype.hasOwnProperty.call(i.evaluations,person.id))],
          ['Согласованы университетом',own.filter(i=>i.history.some(e=>['pilot','implemented','scaled'].includes(e.status)) || ['pilot','decision','implemented','scaled'].includes(i.status))],
          ['Внедрённые предложения',own.filter(i=>['implemented','scaled'].includes(i.status))]
        ] as const).map(([label,rows])=>rows.length ? <details key={label}><summary><span>{tr(label)}</span><b>{rows.length}</b></summary>
          {rows.map(i=><button className="activity" key={i.id} onClick={()=>open(i.id)}>{i.title}<small>{tr(phase(i))} ↗</small></button>)}</details>
          : <div className="impact-zero" key={label}><span>{tr(label)}</span><b>0</b></div>)}
        {!own.length && !backed.length && !teams.length && !history.length && !contributions.length && <p>{tr('Начните с идеи, которой вам не хватает в кампусе.')} <button className="inline-link" onClick={()=>open('new')}>{tr('Предложить идею')} ↗</button></p>}
      </section>
      <section className="panel">
        <h2>{tr("Вклад в идеи · ")}{contributions.length}</h2>
        {contributions.map(({ i, s }) => (
          <button className="activity" key={s.id} onClick={() => open(i.id)}>
            <b>{i.title}</b>
            {s.description}
          </button>
        ))}
        {!contributions.length && <p>{tr("Здесь появятся ваши дополнения и варианты реализации.")}</p>}
      </section>
      <section className="panel">
        <h2>{tr("История активности")}</h2>
        {history.map(({ i, event, index }) => (
          <button className="activity" key={i.id + '-' + index} onClick={() => open(i.id)}>
            <small>
              {dateLabel(event.at)} · {tr(event.stage || statusLabels[event.status])}
            </small>
            <b>{i.title}</b>
            {historyText(event)}
          </button>
        ))}
        {!history.length && <p>{tr("Пока нет событий с указанием вашего авторства.")}</p>}
      </section>
    </div>
  )
}
