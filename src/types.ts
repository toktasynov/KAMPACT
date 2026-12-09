export type Role = 'student' | 'admin' | 'business'
export type View = 'about' | 'campus' | 'feed' | 'mine' | 'lab' | 'library' | 'overview' | 'home' | 'inProgress' | 'alerts' | 'profile' | 'partners' | 'global'
  | 'saved' | 'settings' | 'moderation' | 'reviewQueue' | 'active' | 'resources' | 'agreements' | 'analytics'
  | 'opportunities' | 'requests' | 'offers' | 'partnerships' | 'participation'
export type Status = 'submitted' | 'review' | 'pilot' | 'decision' | 'implemented' | 'scaled' | 'declined'
export type PilotDecision = 'implement' | 'refine' | 'close'

export interface HistoryEntry {
  status: Status
  stage?: string
  actorId?: string
  actor?: string
  at: string
  note: string
}

export type ContributionKind = 'author' | 'addition' | 'alternative'

export interface Material {
  name: string
  url: string
  image: boolean
}

export interface Solution {
  authorId?: string
  kind?: ContributionKind
  id: string
  author: string
  description: string
  createdAt: string
}

export interface Pilot {
  startDate?: string
  place?: string
  capacity?: number
  attendance?: number
  repeats?: number
  satisfaction?: number
  spent?: number
  owner: string
  dueDate: string
  budget: string
  metric: string
  resources?: string
  unit?: string
  baseline?: number
  target?: number
  result?: number
  solutionId?: string
  observation: string
  decision?: PilotDecision
}

export type Campus = string
export type EditableIdea = Pick<Initiative, 'title' | 'description' | 'benefit' | 'resources' | 'executor' | 'estimate' | 'category' | 'location'>
export interface Initiative {
  implementation?: {owner:string;resources:string;cost:string}
  executor?:string
  interested?: string[]
  registrations?: string[]
  relatedIds?: string[]
  reviewHold?: string
  samplePilot?:string
  sampleCampus?:string
  publicCopy?:true
  publicVotes?:number
  campus?: Campus
  thresholdOverride?: number
  threshold?: number
  queued?: boolean
  estimate?: string
  reviewOwner?: string
  reviewDue?: string
  partnerNeed?: string
  publishedAt?: string
  participationResult?: string
  offers?: { id: string; businessId?: string; kind: string; description: string; state: 'Предложено' | 'Согласовано' | 'Отклонено' }[]
  evaluations?: Record<string, string>
  sourceId?: string
  id: string
  number: string
  title: string
  location: string
  category: string
  description?: string
  benefit?: string
  resources?: string
  members?: string[]
  materials?: Material[]
  cover?: string
  problem?: string
  authorId?: string
  published?: boolean
  suggestedSolution?: string
  author: string
  createdAt: string
  status: Status
  supporters: string[]
  solutions: Solution[]
  history: HistoryEntry[]
  pilot?: Pilot
  decisionNote?: string
}
