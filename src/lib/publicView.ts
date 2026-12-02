import type { Accomplishment, Evidence, Metric, Profile, Project, Workspace } from './types'

export interface PublicProject {
  project: Pick<Project, 'id' | 'name' | 'description' | 'problem' | 'users' | 'status' | 'stack' | 'links'> & {
    decisions: Project['decisions']
    records: Project['records']
    limitations: Project['limitations']
    milestones: Project['milestones']
  }
  accomplishments: { a: Accomplishment; evidence: Evidence[]; metrics: Metric[] }[]
  metrics: Metric[]
  attachments: Evidence[]
}

export interface PublicView {
  profile: Pick<Profile, 'name' | 'handle' | 'headline' | 'bio' | 'links'>
  projects: PublicProject[]
}

/**
 * The only function the public page reads from. Everything is private unless the portfolio is
 * published AND the project is public AND the individual item is public. Anything not listed here
 * (private accomplishments, private evidence, self-only fields) never reaches the public page.
 */
export function publicView(ws: Workspace, handle: string): PublicView | null {
  const p = ws.profile
  if (!p.published || !p.handle || p.handle !== handle) return null
  const projects = ws.projects
    .filter((x) => x.public)
    .map<PublicProject>((x) => {
      const accs = ws.accomplishments.filter((a) => a.projectId === x.id && a.public)
      const accIds = new Set(accs.map((a) => a.id))
      return {
        project: {
          id: x.id,
          name: x.name,
          description: x.description,
          problem: x.problem,
          users: x.users,
          status: x.status,
          stack: x.stack,
          links: x.links,
          decisions: x.decisions.filter((d) => d.public),
          records: x.records.filter((r) => r.public),
          limitations: x.limitations.filter((l) => l.public),
          milestones: x.milestones,
        },
        accomplishments: accs.map((a) => ({
          a,
          evidence: ws.evidence.filter((e) => e.accomplishmentId === a.id && e.public),
          metrics: ws.metrics.filter((m) => m.accomplishmentId === a.id && m.public),
        })),
        metrics: ws.metrics.filter((m) => m.projectId === x.id && m.public && (!m.accomplishmentId || !accIds.has(m.accomplishmentId))),
        attachments: ws.evidence.filter((e) => e.projectId === x.id && !e.accomplishmentId && e.public),
      }
    })
  return {
    profile: { name: p.name, handle: p.handle, headline: p.headline, bio: p.bio, links: p.links },
    projects,
  }
}
