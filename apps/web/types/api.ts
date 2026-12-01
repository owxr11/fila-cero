// Tipos compartidos con la API (contrato: docs/contrato.md)

export type Role = 'VISITOR' | 'OPERATOR' | 'ADMIN'

export type TicketStatus = 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'DONE' | 'CANCELLED'

export interface ApiEnvelope<T> {
  success: boolean
  data: T
  meta?: {
    count?: number
    requestId?: string
  }
}

export interface ApiErrorBody {
  success?: false
  error?: {
    code?: string
    message?: string
    details?: unknown
  }
  message?: string
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
  active: boolean
  createdAt?: string | null
  updatedAt?: string | null
}

export interface UserPayload {
  name: string
  email: string
  password: string
  role: Role
}

export type UserUpdate = Partial<Pick<User, 'name' | 'role' | 'active'>>

export interface AuthResponse {
  user: User
  accessToken: string
  refreshToken: string
}

export interface Service {
  id: string
  orgId: string
  name: string
  prefix: string
  active: boolean
  createdAt?: string | null
  updatedAt?: string | null
}

export interface ServicePayload {
  name: string
  prefix: string
  active: boolean
}

export interface Counter {
  id: string
  orgId: string
  name: string
  serviceIds: string[]
  active: boolean
  open?: boolean
  createdAt?: string | null
  updatedAt?: string | null
}

export interface CounterPayload {
  name: string
  serviceIds: string[]
  active: boolean
}

export interface Ticket {
  id: string
  orgId: string
  serviceId: string
  serviceName: string
  number: number
  code: string
  dayKey: string
  status: TicketStatus
  counterId?: string | null
  createdAt?: string | null
  calledAt?: string | null
  startedAt?: string | null
  finishedAt?: string | null
  operatorId?: string | null
  cancelledAt?: string | null
  recalledAt?: string | null
  recallCount?: number
}

export interface TicketStatusView {
  id: string
  code: string
  serviceName: string
  status: TicketStatus
  ahead: number
  counterId?: string | null
  counterName?: string | null
  estimatedMinutes: number
  isDefault: boolean
  ticketsSampled: number
  estimatedWaitTimeMinutes?: number
  isDefaultEstimate?: boolean
  ticketsUsed?: number
  estimate?: WaitEstimate
}

export interface WaitEstimate {
  status: 'OK' | 'NO_WAIT' | 'NO_OPEN_COUNTERS'
  estimatedMinutes: number | null
  minMinutes: number | null
  maxMinutes: number | null
  rangeText: string
  isDefault: boolean
  ticketsSampled: number
  discardedOld: number
  discardedExtreme: number
  averageDurationMinutes: number
  openCounters: number
 }

export interface QueueView {
  serviceId: string
  dayKey: string
  current: (Pick<Ticket, 'id' | 'code' | 'counterId'> & { counterName?: string | null }) | null
  waiting: Pick<Ticket, 'id' | 'code' | 'number'>[]
  estimatedMinutes: number
  isDefault: boolean
  ticketsSampled: number
  estimatedWaitTimeMinutes?: number
  isDefaultEstimate?: boolean
  ticketsUsed?: number
  estimate?: WaitEstimate
}

export interface Organization {
  id: string
  name: string
  address: string
  schedule: string
  message: string
  active: boolean
  updatedAt?: string | null
}

export type OrganizationPayload = Partial<Pick<Organization, 'name' | 'address' | 'schedule' | 'message'>>

export interface HistoryFilters {
  date?: string
  serviceId?: string
  counterId?: string
  status?: TicketStatus | ''
}

export interface HistoryTicket {
  id: string
  serviceId: string
  serviceName: string | null
  number: number
  code: string
  dayKey: string
  status: TicketStatus
  counterId: string | null
  counterName: string | null
  createdAt: string | null
  calledAt: string | null
  startedAt: string | null
  finishedAt: string | null
  cancelledAt: string | null
  waitMinutes: number | null
  attentionMinutes: number | null
}

export interface CounterSummary {
  counterId: string | null
  counterName: string
  attended: number
  cancelled: number
  averageAttentionMinutes: number | null
}

export interface HistorySummary {
  filters: HistoryFilters & { date: string }
  counters: CounterSummary[]
  totals: {
    attended: number
    cancelled: number
    averageAttentionMinutes: number | null
  }
}

export interface CounterStats {
  counterId: string | null
  counterName: string
  attended: number
  cancelled: number
  averageWaitMinutes: number | null
  averageAttentionMinutes: number | null
}

export interface OperatorStats {
  operatorId: string | null
  operatorName: string
  attended: number
  cancelled: number
  averageWaitMinutes: number | null
  averageAttentionMinutes: number | null
}

export interface HourlyTicketStat {
  hour: number
  label: string
  issued: number
  attended: number
  cancelled: number
}

export interface TodayStats {
  date: string
  serviceId: string | null
  serviceName: string | null
  totals: {
    issued: number
    attended: number
    cancelled: number
    waiting: number
    inProgress: number
    averageWaitMinutes: number | null
    averageAttentionMinutes: number | null
  }
  byCounter: CounterStats[]
  byOperator: OperatorStats[]
  byHour: HourlyTicketStat[]
  peakHour: {
    hour: number
    label: string
    issued: number
  } | null
}

export type TicketEventType = 'CREATED' | 'CALLED' | 'RECALLED' | 'STARTED' | 'FINISHED' | 'CANCELLED'

export interface TicketEvent {
  id: string
  type: TicketEventType
  from: TicketStatus | null
  to: TicketStatus | null
  reason: string | null
  counterId: string | null
  counterName: string | null
  operatorId: string | null
  operatorName: string | null
  at: string | null
}

export interface TicketTimeline {
  ticketId: string
  code: string
  status: TicketStatus
  events: TicketEvent[]
}

export interface MyAttention {
  id: string
  code: string
  serviceName: string | null
  counterId: string | null
  startedAt: string | null
  finishedAt: string | null
  attentionMinutes: number | null
}

export interface MyAttentions {
  dayKey: string
  attended: number
  averageAttentionMinutes: number | null
  tickets: MyAttention[]
}
