import type { IconName } from './icons';

// sample data only: no real clients, projects or people

export type TypeKey = 'task' | 'review' | 'loop' | 'general' | 'create';
export type StateKey = 'working' | 'waiting' | 'permission' | 'error' | 'idle' | 'exited';
export type HarnessKey = 'claude' | 'codex' | 'pi' | 'opencode';
export type ProjectKey = 'atlas-web' | 'pulse-api' | 'ledger' | 'notes-app';

export const TYPES: Record<TypeKey, { label: string; icon: IconName; token: string; ink: string }> = {
  task: { label: 'Dev', icon: 'dev', token: '--type-task', ink: '--type-task' },
  review: { label: 'Review', icon: 'review', token: '--type-review', ink: '--type-review-ink' },
  loop: { label: 'Loop', icon: 'loop', token: '--type-loop', ink: '--type-loop' },
  general: { label: 'General', icon: 'general', token: '--type-general', ink: '--type-general' },
  create: { label: 'Create', icon: 'create', token: '--type-create', ink: '--type-create' },
};

// the start card's quick types, in the console's order
export const QUICK_TYPES: TypeKey[] = ['task', 'review', 'loop', 'general'];

export type Shape = 'solid' | 'ring' | 'diamond' | 'cross' | 'hollow' | 'exit';

export const STATES: Record<StateKey, { label: string; token: string; shape: Shape; attention: boolean }> = {
  working: { label: 'Working', token: '--state-work', shape: 'solid', attention: false },
  waiting: { label: 'Waiting for you', token: '--state-wait', shape: 'ring', attention: true },
  permission: { label: 'Needs approval', token: '--state-perm', shape: 'diamond', attention: true },
  error: { label: 'Stopped on an error', token: '--state-err', shape: 'cross', attention: true },
  idle: { label: 'Idle', token: '--state-idle', shape: 'hollow', attention: false },
  exited: { label: 'Exited', token: '--state-idle', shape: 'exit', attention: false },
};

export const HARNESSES: Record<HarnessKey, { label: string; token: string }> = {
  claude: { label: 'Claude Code', token: '--harness-claude' },
  codex: { label: 'Codex', token: '--harness-codex' },
  pi: { label: 'Pi', token: '--harness-pi' },
  opencode: { label: 'OpenCode', token: '--harness-opencode' },
};

export const PROJECTS: Record<ProjectKey, { token: string; initial: string }> = {
  'atlas-web': { token: '--hue-sky', initial: 'a' },
  'pulse-api': { token: '--hue-orchid', initial: 'p' },
  ledger: { token: '--hue-iris', initial: 'l' },
  'notes-app': { token: '--hue-lime', initial: 'n' },
};

export const PROJECT_KEYS = Object.keys(PROJECTS) as ProjectKey[];

// a ready-made board most scenes can start from
export const SAMPLE_ROWS = {
  datepicker: { type: 'task', title: 'Date picker loses focus in Safari', project: 'atlas-web', ticket: 'ATL-311', git: '+31 −4 · 2 files', state: 'permission', age: '2m' },
  checkout: { type: 'task', title: 'Checkout: address step with autocomplete', project: 'atlas-web', ticket: 'ATL-302', git: '+214 −37 · 6 files', state: 'working', age: '2m' },
  ratelimit: { type: 'review', title: 'PR #482 · Rate limiter for public routes', project: 'pulse-api', harness: 'codex', git: '2 checks running', state: 'waiting', age: '9m' },
  audit: { type: 'loop', title: 'Loop: nightly dependency audit', project: 'pulse-api', harness: 'pi', git: 'every 6 h · run 14', state: 'working', age: '31m' },
  invoices: { type: 'task', title: 'Migrate invoices to ledger v2 schema', project: 'ledger', ticket: 'LED-214', git: '+412 −96 · 9 files', state: 'permission', age: '14m' },
  drafts: { type: 'task', title: 'Offline sync drops drafts on reconnect', project: 'notes-app', harness: 'opencode', ticket: 'NOTE-88', git: '+58 −12 · 3 files', state: 'error', age: '4m' },
  reports: { type: 'general', title: 'Explore monthly report queries', project: 'ledger', git: 'clean', state: 'working', age: '1h' },
  flaky: { type: 'task', title: 'Flaky date range test in Safari', project: 'atlas-web', harness: 'codex', ticket: 'ATL-297', git: '1 unpushed commit', state: 'idle', age: '3h' },
  releaseNotes: { type: 'general', title: 'Draft the notes-app release notes', project: 'notes-app', git: 'clean', state: 'idle', age: '3h' },
} as const;

// the Linear link that starts the date picker task
export const DATEPICKER_LINK = 'https://linear.app/atlas/issue/ATL-311/date-picker-loses-focus-in-safari';

// short titles for the top bar's session tabs; add the state where used
export const SAMPLE_TABS = {
  datepicker: { title: 'Date picker loses focus', project: 'atlas-web' },
  ratelimit: { title: 'PR #482 · Rate limiter', project: 'pulse-api' },
  checkout: { title: 'Checkout: address step', project: 'atlas-web' },
  invoices: { title: 'Invoices to ledger v2', project: 'ledger' },
  drafts: { title: 'Drafts lost on reconnect', project: 'notes-app' },
  reports: { title: 'Monthly report queries', project: 'ledger' },
} as const;
