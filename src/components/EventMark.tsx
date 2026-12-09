import { Check, ClipboardList, FileText, Flag, FlaskConical, Handshake, MessageSquare, Milestone, Pause, Send, UsersRound, X } from 'lucide-react'
import type { HistoryEntry } from '../types'

export function EventMark({event}:{event:HistoryEntry}) {
  const Icon=event.stage==='Партнёрство' ? Handshake
    : ['Совместное развитие','Ответ университета','Отзыв о результате'].includes(event.stage || '') ? MessageSquare
    : ['Поддержка сообщества','Интерес','Команда','Участие в испытании'].includes(event.stage || '') ? UsersRound
    : event.stage==='Приостановлено' ? Pause
    : event.stage==='Оценка' || event.stage==='Согласование' || event.status==='decision' ? ClipboardList
    : event.stage==='Публикация' || (!event.stage && event.status==='review') ? Send
    : event.status==='scaled' ? Flag : event.status==='implemented' ? Check
    : event.status==='pilot' ? FlaskConical : event.status==='declined' ? X : event.status==='submitted' ? FileText : Milestone
  return <Icon className="event-mark" size={14} strokeWidth={1.7} aria-hidden="true"/>
}
