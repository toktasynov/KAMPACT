import {t as tr} from '../../language'
import type { ReactNode } from 'react'
import { FolderTab } from '../../components/FolderTab'
import { ArrowUpRight, Heart, MapPin, UserRound } from 'lucide-react'
import { canParticipate, phase, type Person } from '../../initiativeWorkflow'
import type { Initiative } from '../../types'
import { dateLabel, voteCount } from '../../format'
import { proposal } from './ideas'

type Props = { idea: Initiative; open: () => void; person?: Person; vote?: (id: string) => void; extra?: ReactNode; variant?: 'note' | 'folder' | 'ballot'; featured?: boolean }

export function IdeaVote({ idea, person, vote }: Pick<Props, 'idea' | 'person' | 'vote'>) {
  const voted = !!person && idea.supporters.includes(person.id)
  const canVote = !!person && canParticipate(idea, person) && (idea.authorId !== person.id || voted)
  if (!canVote || !vote) return null
  return <button className="catalog-vote" aria-pressed={voted} onClick={() => vote(idea.id)}>
    <Heart size={17}/>{voted ? tr("Снять поддержку") : tr("Поддержать")}
  </button>
}

export function IdeaCard({idea, open, person, vote, extra, variant, featured}:Props) {
  const type = variant ?? (['pilot','decision','implemented','scaled'].includes(idea.status) ? 'folder'
    : idea.published && idea.status==='review' && !idea.queued && !idea.reviewHold ? 'ballot' : 'note')
  const id = <code className="plate-number">KP-{idea.number}</code>
  const status = <span className="record-stage">{tr(phase(idea))}</span>
  const category = <span>{idea.samplePilot && tr('Пример')+' · '}{tr(idea.category)}</span>
  const place = idea.location && <span className="idea-location"><MapPin size={14}/>{idea.location}</span>
  const title = <h3><button className="idea-card-open" onClick={open}>{idea.title}</button></h3>
  const copy = <p className="idea-description">{(type==='note' ? proposal(idea) : idea.benefit) || idea.description || idea.benefit || proposal(idea)}</p>
  const dossier = <button className="text-button" onClick={open}>{tr('Открыть досье ')}<ArrowUpRight size={15}/></button>
  const toggle = <IdeaVote idea={idea} person={person} vote={vote}/>
  const total = idea.publicVotes ?? idea.supporters.length
  const formatted = voteCount(total)
  const value = new Intl.NumberFormat(document.documentElement.lang).format(total)
  const unit = formatted.slice(value.length).trim()
  const count = <span className="support-tally" aria-live="polite" aria-atomic="true"><span key={total}>{formatted}</span></span>
  const meta = (first:ReactNode,second:ReactNode)=><div className="idea-meta">{first}<i className="meta-divider" aria-hidden="true"/>{second}</div>
  const classes='initiative-piece option-'+type+(featured?' featured-file':'')
  if(type==='folder')return <article className={classes} data-file-id={idea.id}><FolderTab number={idea.number}/><div className="folder-paper">
    <div>{meta(status,category)}{title}{copy}</div><aside className="folder-margin">{place}
    <div className="pair-actions">{toggle}{dossier}{extra}</div>{!idea.publicCopy && count}</aside></div></article>
  if(type==='ballot')return <article className={classes} data-file-id={idea.id}><div className="ballot-body">
    {meta(id,status)}{title}{copy}<div className="ballot-footer">{place?meta(category,place):category}{dossier}</div></div>
    <aside className="ballot-stub"><div className="vote-readout" aria-live="polite"><strong key={total}>{value}</strong><span>{unit}</span></div>
    <div className="pair-actions">{toggle}{extra}</div></aside></article>
  const initials=(idea.author || '').trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('')
  return <article className={classes} data-file-id={idea.id}><div className="note-byline">
    <span className="author-monogram" aria-hidden="true">{initials || <UserRound size={18}/>}</span>
    <div className="author-details">{idea.author && <><small>{tr('Автор идеи')}</small><strong>{idea.author}</strong></>}
    {idea.createdAt && <time dateTime={idea.createdAt}>{dateLabel(idea.createdAt)}</time>}</div></div>
    <div className="note-content">{meta(id,category)}{title}{copy}<div className="note-footer"><div className="pair-actions">
    {toggle}{idea.status==='review' && count}{dossier}{extra}</div>{place}</div></div><div className="note-stage">{status}</div></article>
}
