import type { Accomplishment, Evidence, Metric, Project } from './types'

/**
 * Example data so a new user can see a filled-in workspace. Every id starts with "sample-"
 * so it can be removed in one step. Nothing here describes a real person or product.
 */
export function sampleData() {
  const now = new Date().toISOString()
  const d = (offset: number) => {
    const t = new Date()
    t.setDate(t.getDate() - offset)
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  }
  const project: Project = {
    id: 'sample-p1',
    name: 'Sample: Recipe Scaler',
    description: 'A small web app that rescales recipe quantities and converts units. Example data, not a real project.',
    problem: 'Scaling recipes by hand leads to arithmetic mistakes, and unit conversions differ between cookbooks.',
    users: 'Home cooks who batch-prep meals.',
    status: 'shipped',
    stack: ['TypeScript', 'React', 'Vite', 'Vitest'],
    links: [{ label: 'Repository', url: 'https://example.com/recipe-scaler' }],
    milestones: [
      { id: 'sample-ms1', title: 'First working scaler', date: d(70), note: 'Scales ingredient amounts by a serving multiplier.' },
      { id: 'sample-ms2', title: 'Unit conversion', date: d(48), note: 'Metric and US customary conversions with rounding rules.' },
      { id: 'sample-ms3', title: 'Public release', date: d(21), note: 'Deployed to a static host.' },
    ],
    decisions: [
      {
        id: 'sample-d1',
        title: 'Keep recipes in the browser',
        choice: 'Store recipes in localStorage with no account system.',
        why: 'The first version only needed one device, and accounts would have delayed release.',
        tradeoff: 'Recipes do not sync between devices.',
        date: d(60),
        public: false,
      },
    ],
    records: [
      { id: 'sample-r1', kind: 'test', title: 'Unit tests for conversion table', result: '42 passing, 0 failing', date: d(45), public: false },
      { id: 'sample-r2', kind: 'deployment', title: 'Production deploy v1.0', result: 'Succeeded on first attempt', date: d(21), public: false },
    ],
    limitations: [
      { id: 'sample-l1', kind: 'limitation', text: 'Fractions are rounded to the nearest eighth.', public: false },
      { id: 'sample-l2', kind: 'debt', text: 'Conversion table lives in one large file and should be split by unit type.', public: false },
    ],
    public: false,
    createdAt: now,
    updatedAt: now,
  }
  const a1: Accomplishment = {
    id: 'sample-a1',
    projectId: project.id,
    title: 'Fixed rounding errors in scaled quantities',
    date: d(40),
    problem: 'Doubling a recipe with 1/3 cup of an ingredient showed 0.67 cup, which no measuring cup has.',
    action: 'Added a rounding step that snaps to common kitchen fractions and covered it with unit tests.',
    why: 'Cooks measure with fractions, so decimals were the wrong output format.',
    result: 'Scaled amounts now display as kitchen fractions.',
    how: 'Ran the same 30 recipes before and after and compared the displayed amounts.',
    lessons: 'Writing the test table first made the edge cases obvious.',
    public: false,
    createdAt: now,
    updatedAt: now,
  }
  const a2: Accomplishment = {
    id: 'sample-a2',
    projectId: project.id,
    title: 'Deployed the first public version',
    date: d(21),
    problem: '',
    action: 'Set up a static deploy from the main branch.',
    why: '',
    result: 'The app is reachable at a public URL.',
    how: '',
    lessons: '',
    public: false,
    createdAt: now,
    updatedAt: now,
  }
  const evidence: Evidence[] = [
    {
      id: 'sample-e1',
      projectId: project.id,
      accomplishmentId: a1.id,
      kind: 'test',
      title: 'Rounding test results',
      url: 'https://example.com/recipe-scaler/tests',
      note: '42 tests passing',
      public: false,
      createdAt: now,
    },
  ]
  const metrics: Metric[] = [
    {
      id: 'sample-m1',
      projectId: project.id,
      accomplishmentId: a1.id,
      kind: 'bugs-resolved',
      name: 'Rounding bugs in sample set',
      value: 0,
      unit: 'bugs',
      baseline: 9,
      periodStart: d(41),
      periodEnd: d(40),
      method: 'Counted recipes whose displayed amounts were not kitchen fractions, out of 30.',
      source: 'Manual comparison script',
      verification: 'measured',
      public: false,
      createdAt: now,
    },
    {
      id: 'sample-m2',
      projectId: project.id,
      kind: 'users-reached',
      name: 'People who tried it',
      value: 12,
      unit: 'users',
      periodStart: d(20),
      periodEnd: d(10),
      method: '',
      source: '',
      verification: 'self-reported',
      public: false,
      createdAt: now,
    },
  ]
  return { projects: [project], accomplishments: [a1, a2], evidence, metrics }
}
