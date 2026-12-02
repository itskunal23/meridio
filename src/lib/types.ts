export type ProjectStatus = 'building' | 'shipped' | 'paused' | 'archived'

export type Verification = 'self-reported' | 'measured' | 'verified'

export type EvidenceKind = 'link' | 'screenshot' | 'test' | 'deployment' | 'measurement' | 'other'

export type MetricKind =
  | 'users-reached'
  | 'customers-served'
  | 'time-saved'
  | 'performance'
  | 'bugs-resolved'
  | 'cost-reduced'
  | 'features-shipped'
  | 'deployments'
  | 'reliability'

export interface Link {
  label: string
  url: string
}

export interface Decision {
  id: string
  title: string
  choice: string
  why: string
  tradeoff: string
  date: string
  public: boolean
}

export interface RunRecord {
  id: string
  kind: 'test' | 'deployment'
  title: string
  result: string
  date: string
  url?: string
  public: boolean
}

export interface Limitation {
  id: string
  kind: 'limitation' | 'debt'
  text: string
  public: boolean
}

export interface Milestone {
  id: string
  title: string
  date: string
  note: string
}

export interface Project {
  id: string
  name: string
  description: string
  problem: string
  users: string
  status: ProjectStatus
  stack: string[]
  links: Link[]
  milestones: Milestone[]
  decisions: Decision[]
  records: RunRecord[]
  limitations: Limitation[]
  public: boolean
  createdAt: string
  updatedAt: string
}

export interface Accomplishment {
  id: string
  projectId: string
  title: string
  date: string
  problem: string
  action: string
  why: string
  result: string
  how: string
  lessons: string
  public: boolean
  createdAt: string
  updatedAt: string
}

export interface Evidence {
  id: string
  projectId: string
  accomplishmentId?: string
  kind: EvidenceKind
  title: string
  url?: string
  /** Image bytes as a data URL. Only raster image types are accepted. */
  dataUrl?: string
  note: string
  public: boolean
  createdAt: string
}

export interface Metric {
  id: string
  projectId: string
  accomplishmentId?: string
  kind: MetricKind
  name: string
  value: number
  unit: string
  periodStart: string
  periodEnd: string
  baseline?: number
  /** Which direction counts as an improvement. Missing means it is inferred from the kind. */
  better?: 'lower' | 'higher'
  method: string
  source: string
  sourceUrl?: string
  verification: Verification
  /** Who or what confirmed the number. Required for 'verified'. */
  verifiedBy?: string
  public: boolean
  createdAt: string
}

export interface Profile {
  name: string
  handle: string
  headline: string
  bio: string
  links: Link[]
  published: boolean
}

export interface Workspace {
  version: 1
  profile: Profile
  projects: Project[]
  accomplishments: Accomplishment[]
  evidence: Evidence[]
  metrics: Metric[]
  sample: boolean
}
