import type { EvidenceKind, MetricKind, ProjectStatus, Verification } from './types'

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  building: 'Building',
  shipped: 'Shipped',
  paused: 'Paused',
  archived: 'Archived',
}

export const VERIFICATION_LABEL: Record<Verification, string> = {
  'self-reported': 'Self-reported',
  measured: 'Measured',
  verified: 'Independently verified',
}

export const VERIFICATION_SHORT: Record<Verification, string> = {
  'self-reported': 'Self-reported',
  measured: 'Measured',
  verified: 'Verified',
}

export const VERIFICATION_HELP: Record<Verification, string> = {
  'self-reported': 'You entered this number. Nothing outside your own records backs it up.',
  measured: 'Taken from a tool, log, or test you ran. The method and source are recorded.',
  verified: 'Someone other than you confirmed it, such as a customer, employer, or third-party report.',
}

export const EVIDENCE_LABEL: Record<EvidenceKind, string> = {
  link: 'Link',
  screenshot: 'Screenshot',
  test: 'Test result',
  deployment: 'Deployment record',
  measurement: 'Measurement',
  other: 'Other',
}

export const METRIC_KIND: Record<MetricKind, { label: string; unit: string }> = {
  'users-reached': { label: 'Users reached', unit: 'users' },
  'customers-served': { label: 'Customers served', unit: 'customers' },
  'time-saved': { label: 'Time saved', unit: 'hours' },
  performance: { label: 'Performance improvement', unit: 'ms' },
  'bugs-resolved': { label: 'Bugs resolved', unit: 'bugs' },
  'cost-reduced': { label: 'Cost reduced', unit: 'USD' },
  'features-shipped': { label: 'Features shipped', unit: 'features' },
  deployments: { label: 'Deployments completed', unit: 'deploys' },
  reliability: { label: 'Reliability improvement', unit: '%' },
}

/** Plain-language wording for the choice a person makes. The stored values and badges keep their short names. */
export const VERIFICATION_CHOICE: Record<Verification, { label: string; help: string }> = {
  'self-reported': { label: 'I entered this number', help: 'Self-reported. Nothing outside your own records backs it up yet.' },
  measured: { label: 'I measured it with a tool or test', help: 'Measured. You will record the method and source.' },
  verified: { label: 'Someone else confirmed it', help: 'Independently verified. A customer, employer, or third-party report backs it up.' },
}

/** Measurements are only comparable within a group, so the Impact page lists them by group. */
export const METRIC_GROUP: Record<MetricKind, string> = {
  'users-reached': 'Adoption',
  'customers-served': 'Adoption',
  'features-shipped': 'Delivery',
  deployments: 'Delivery',
  'time-saved': 'Time',
  performance: 'Speed',
  'bugs-resolved': 'Reliability',
  reliability: 'Reliability',
  'cost-reduced': 'Cost',
}
export const METRIC_GROUP_ORDER = ['Adoption', 'Delivery', 'Time', 'Speed', 'Reliability', 'Cost']
