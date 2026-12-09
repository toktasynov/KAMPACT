import {decisionReason} from '../initiatives/impactData'
import {phase} from '../../initiativeWorkflow'
import { ArrowUpRight } from 'lucide-react'
import {t as tr} from '../../language'
import type { Initiative } from '../../types'

export function JournalEntry({ item, open }: { item: Initiative; open: () => void }) {
  const pilot = item.pilot
  return <article className="journal-entry">
    <header className="journal-ref"><span>Impact Journal</span><code>KP-{item.number}</code></header>
    <button onClick={open} className="journal-title">{item.title} <ArrowUpRight size={16}/></button>
    <small>{tr(item.pilot?.decision==="refine"?"Повторное испытание":phase(item))}{item.location && " · "+item.location}</small>
    {pilot?.result != null && <p><strong>{pilot.baseline != null && <>{pilot.baseline} → </>}{pilot.result} {pilot.unit}</strong> · {pilot.metric}</p>}
    <p>{decisionReason(item) || pilot?.observation || tr("Измерение для этой записи не указано.")}</p>
  </article>
}
