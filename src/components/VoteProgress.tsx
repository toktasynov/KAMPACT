import { ThumbsUp } from 'lucide-react'
import { t } from '../language'
import type { Initiative } from '../types'

export function VoteProgress({ item }: { item: Initiative }) {
  const votes = item.publicVotes ?? item.supporters.length
  return <div className="vote-meter vote-count"><ThumbsUp size={17} aria-hidden="true"/>
    <span>{t('Голоса сообщества')}</span><strong className="vote-number" key={votes}>{votes.toLocaleString(document.documentElement.lang)}</strong>
  </div>
}
