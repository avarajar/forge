import { describe, expect, it } from 'vitest'
import { parseVoiceCommand, voiceTicket, missingFor, withClipboard, findExisting, misheard, ticketPrefixesOf } from './voiceCommand.js'

const known = {
  projects: ['orky', 'kioku', 'acmeacme', 'acmeacme-pos', 'reviews', 'summer-general', 'studioOS', 'cw'],
  accounts: ['work', 'personal'],
}
const parse = (text: string) => parseVoiceCommand(text, known)

describe('parseVoiceCommand', () => {
  it('reads a general session with skipped permissions and the default model', () => {
    const c = parse('Inicia una sesión en el proyecto Orky general, saltando permisos y con el modelo por defecto.')
    expect(c).toMatchObject({ type: 'general', project: 'orky', skipPermissions: true })
    expect(c.model).toBeUndefined()
  })

  it('hears a project name whisper spelled another way', () => {
    expect(parse('abre una sesión general en orqui').project).toBe('orky')
    expect(parse('inicia sesión en kiocu').project).toBe('kioku')
    expect(parse('sesión general en acme acme').project).toBe('acmeacme')
    expect(parse('sesión general en studio os').project).toBe('studioOS')
  })

  it('prefers the longer project when both are said', () => {
    expect(parse('sesión general en acmeacme pos').project).toBe('acmeacme-pos')
    expect(parse('sesión en summer general').project).toBe('summer-general')
  })

  it('does not take a type word for a project', () => {
    const c = parse('inicia una review de la PR 45 en orky')
    expect(c.project).toBe('orky')
    expect(c).toMatchObject({ type: 'review', task: '45' })
  })

  it('understands the ways of saying skip permissions', () => {
    for (const text of ['general en orky esquipiando permisos', 'general en orky skipping permissions', 'general en orky sin permisos', 'general en orky modo yolo', 'general en orky sin pedir permiso']) {
      expect(parse(text).skipPermissions, text).toBe(true)
    }
    expect(parse('general en orky').skipPermissions).toBe(false)
  })

  it('reads a model and a harness', () => {
    expect(parse('general en orky con opus').model).toBe('opus')
    expect(parse('general en orky con el modelo sonet').model).toBe('sonnet')
    expect(parse('general en orky con codex').harness).toBe('codex')
    expect(parse('general en orky con claude').harness).toBe('claude')
  })

  it('reads an account only after the word for it', () => {
    expect(parse('general en orky con la cuenta personal').account).toBe('personal')
    expect(parse('general en kioku as account work').account).toBe('work')
    expect(parse('general en orky').account).toBeUndefined()
  })

  it('starts a dev task from a dictated ticket', () => {
    const c = parse('inicia la sesión del ticket TIK 123 en orky')
    expect(c).toMatchObject({ type: 'dev', project: 'orky', ticket: 'TIK-123', task: 'https://linear.app/issue/TIK-123' })
  })

  it('starts a dev task from a described job', () => {
    const c = parse('crea una tarea en orky para arreglar el login, saltando permisos')
    expect(c).toMatchObject({ type: 'dev', project: 'orky', skipPermissions: true, description: 'arreglar el login' })
    expect(c.task).toBe('arreglar-el-login')
  })

  it('asks for the clipboard', () => {
    expect(parse('inicia una sesión en orky con lo que copié').clipboard).toBe(true)
    expect(parse('start a session in orky with the clipboard').clipboard).toBe(true)
  })

  it('reads a loop as a loop', () => {
    expect(parse('un loop en orky').type).toBe('loop')
  })

  it('defaults to a general session', () => {
    expect(parse('abre una sesión en kioku').type).toBe('general')
  })
})

describe('voiceTicket', () => {
  it('normalises the ways whisper writes a ticket id', () => {
    expect(voiceTicket('el ticket TIK-123')).toBe('TIK-123')
    expect(voiceTicket('ticket tik 123')).toBe('TIK-123')
    expect(voiceTicket('ticket T I K 45')).toBe('TIK-45')
    expect(voiceTicket('issue eng guion 7')).toBe('ENG-7')
    expect(voiceTicket('arregla ABC-9 ya')).toBe('ABC-9')
    expect(voiceTicket('una sesión en orky')).toBeNull()
  })
})

describe('missingFor', () => {
  it('names what a launch still needs', () => {
    expect(missingFor(parse('una review'))).toEqual(['project', 'task'])
    expect(missingFor(parse('general en orky'))).toEqual([])
    expect(missingFor(parse('un loop en orky'))).toEqual(['loop'])
  })
})

describe('withClipboard', () => {
  const said = (text: string) => parse(text)
  it('turns a copied PR link into a review when no type was said', () => {
    const c = withClipboard(said('una sesión en orky con lo que copié'), 'https://github.com/o/r/pull/12')
    expect(c).toMatchObject({ type: 'review', task: 'https://github.com/o/r/pull/12', clipboard: false })
  })
  it('turns a copied Linear id into a ticket link', () => {
    const c = withClipboard(said('una sesión en orky con lo que copié'), ' tik-77 ')
    expect(c).toMatchObject({ type: 'dev', ticket: 'TIK-77', task: 'https://linear.app/issue/TIK-77' })
  })
  it('keeps a type that was said', () => {
    expect(withClipboard(said('una review en orky con lo que copié'), 'https://linear.app/x/issue/TIK-1').type).toBe('review')
  })
  it('drops an empty clipboard', () => {
    expect(withClipboard(said('una tarea en orky con lo que copié'), '  ').clipboard).toBe(false)
  })
})

describe('MCPs by voice', () => {
  it('turns every MCP off', () => {
    for (const text of ['general en orky sin mcps', 'general en orky sin MCP\'s', 'general en orky without mcps', 'general en orky sin ningún mcp']) {
      expect(parse(text).mcps, text).toBe('none')
    }
  })
  it('keeps the defaults or loads them all', () => {
    expect(parse('general en orky solo con los mcps por defecto').mcps).toBe('defaults')
    expect(parse('general en orky con los mcp default').mcps).toBe('defaults')
    expect(parse('general en orky con todos los mcps').mcps).toBe('all')
    expect(parse('general en orky with all mcps').mcps).toBe('all')
  })
  it('says nothing when nothing was said', () => {
    expect(parse('general en orky').mcps).toBeUndefined()
  })
  it('does not mix MCPs up with permissions or the project', () => {
    const c = parse('una review de la PR 12 en kioku sin mcps saltando permisos')
    expect(c).toMatchObject({ type: 'review', task: '12', project: 'kioku', mcps: 'none', skipPermissions: true })
  })
})

describe('findExisting', () => {
  const s = (project: string, type: string, task: string | undefined, sessionDir: string, last = '2026-12-01T00:00:00Z', status = 'active') =>
    ({ project, type, task, sessionDir, status, last_opened: last })
  const sessions = [
    s('orky', 'task', 'TIK-123', 'task-TIK-123'),
    s('orky', 'review', '45', 'review-pr-45'),
    s('acmeacme-pos', 'task', 'shop-42-notificaciones-pedido', 'task-shop-42-notificaciones-pedido'),
    s('orky', 'general', undefined, 'general-work-1', '2026-12-01T00:00:00Z'),
    s('orky', 'general', undefined, 'general-work-2', '2026-12-03T00:00:00Z'),
    s('orky', 'task', 'arreglar-el-login', 'task-arreglar-el-login', '2026-12-01T00:00:00Z', 'done'),
  ]
  const find = (text: string) => findExisting(parse(text), sessions)?.sessionDir

  it('finds the open session of a ticket, a PR or a named task', () => {
    expect(find('inicia la sesión del ticket TIK 123 en orky')).toBe('task-TIK-123')
    expect(find('review de la PR 45 en orky')).toBe('review-pr-45')
  })
  it('never offers a closed session', () => {
    expect(find('una tarea en orky para arreglar el login')).toBeUndefined()
  })
  it('does not reuse a general session unless asked to resume', () => {
    expect(find('una sesión general en orky')).toBeUndefined()
    expect(find('retoma la sesión general en orky')).toBe('general-work-2')
  })
  it('resumes by the words of a task name', () => {
    expect(find('retoma la de notificaciones en acmeacme pos')).toBe('task-shop-42-notificaciones-pedido')
    expect(find('continúa con la de notificaciones')).toBe('task-shop-42-notificaciones-pedido')
  })
  it('reads resume words', () => {
    expect(parse('retoma la sesión en orky').resume).toBe(true)
    expect(parse('abre la sesión de notificaciones').resume).toBe(true)
    expect(parse('abre una sesión en orky').resume).toBe(false)
  })
})

describe('findExisting by number and name', () => {
  const s = (project: string, type: string, task: string | undefined, sessionDir: string, last = '2026-12-01T00:00:00Z') =>
    ({ project, type, task, sessionDir, status: 'active', last_opened: last })
  const sessions = [
    s('atlas', 'review', undefined, 'review-pr-24816'),
    s('atlas', 'task', 'ABC-9355', 'task-ABC-9355'),
    s('atlas', 'task', 'BE-30', 'task-BE-30'),
    s('acmeacme-pos', 'task', 'shop-42-notificaciones', 'task-shop-42-notificaciones'),
  ]
  const known2 = { projects: ['atlas', 'acmeacme-pos', 'orky'], accounts: ['team'] }
  const find = (text: string) => findExisting(parseVoiceCommand(text, known2), sessions)?.sessionDir

  it('joins the thousands whisper separates', () => {
    expect(parseVoiceCommand('review de la PR 24.816 en atlas', known2).task).toBe('24816')
    expect(parseVoiceCommand('review de la PR 24,816 en atlas', known2).task).toBe('24816')
  })
  it('finds a review by its PR number however it is said', () => {
    expect(find('abre la review 24816 de atlas')).toBe('review-pr-24816')
    expect(find('abre la sesión de la 24.816 en átlas')).toBe('review-pr-24816')
    expect(find('review de la PR 24816 en atlas')).toBe('review-pr-24816')
    expect(find('la 24816')).toBe('review-pr-24816')
  })
  it('finds a task by the number in its ticket', () => {
    expect(find('abre la sesión 9355')).toBe('task-ABC-9355')
    expect(find('inicia la sesión de shop 42')).toBe('task-shop-42-notificaciones')
  })
  it('starts a new one when asked for a new one or nothing matches', () => {
    expect(find('una nueva sesión general en atlas')).toBeUndefined()
    expect(find('una sesión general en atlas')).toBeUndefined()
    expect(find('una sesión en orky')).toBeUndefined()
  })
})

describe('what whisper really wrote', () => {
  const s = (project: string, type: string, sessionDir: string, last: string) => ({ project, type, task: undefined, sessionDir, status: 'active', last_opened: last })
  const sessions = [s('atlas', 'review', 'review-pr-24816', '2026-12-03T22:08:07Z'), s('atlas', 'general', 'general-team-1', '2026-12-03T22:09:07Z')]
  const known3 = { projects: ['atlas', 'orky'], accounts: ['team'] }
  const parse3 = (text: string) => parseVoiceCommand(text, known3)
  const find = (text: string) => findExisting(parse3(text), sessions)?.sessionDir

  it('reads a PR number glued to PR', () => {
    expect(parse3('Abre la sesión del PR24816 de Átlas.')).toMatchObject({ type: 'review', task: '24816' })
    expect(parse3('review del PR#24816 en atlas').task).toBe('24816')
    expect(find('Abre la sesión del PR24816 de Átlas.')).toBe('review-pr-24816')
  })
  it('reads re-tomar as resume', () => {
    expect(parse3('Re-tomar la sesión de review del PR24168 de Átlas.').resume).toBe(true)
    expect(parse3('re tomar la review de atlas').resume).toBe(true)
  })
  it('offers the running review whose number is a digit or two off', () => {
    expect(find('Retomar la sesión de review del PR24168 de Átlas.')).toBe('review-pr-24816')
    expect(misheard(parse3('Retomar la sesión de review del PR24168 de Átlas.'), sessions[0])).toBe('24168')
    expect(misheard(parse3('review del PR 24816 en atlas'), sessions[0])).toBeUndefined()
  })
  it('never falls back to another session when a number names none', () => {
    expect(find('retoma la sesión 55555 en atlas')).toBeUndefined()
  })
})

describe('ticket ids without the word ticket', () => {
  const withPrefixes = { ...known, ticketPrefixes: ['ABC', 'BE'] }
  const p = (text: string) => parseVoiceCommand(text, withPrefixes)

  it('reads an id after tarea, task, card or issue', () => {
    expect(p('crea una tarea en orky de TIK 123')).toMatchObject({ type: 'dev', ticket: 'TIK-123', project: 'orky' })
    expect(p('crea una tarea tik 123 en orky').ticket).toBe('TIK-123')
    expect(p('nueva tarjeta en orky la tik 45').ticket).toBe('TIK-45')
    expect(p('start a task in orky for tik 9').ticket).toBe('TIK-9')
  })
  it('reads an id whisper wrote in capitals', () => {
    expect(p('en orky TIK 123 saltando permisos').ticket).toBe('TIK-123')
  })
  it('reads an id whose prefix is a known team', () => {
    expect(p('abre la de abc 9355 en orky').ticket).toBe('ABC-9355')
    expect(p('la de be 30').ticket).toBe('BE-30')
  })
  it('does not take common words for a team', () => {
    expect(p('una tarea en orky para 3 cosas').ticket).toBeUndefined()
    expect(p('general en orky con opus 4').ticket).toBeUndefined()
    expect(p('review de la PR 45 en orky').ticket).toBeUndefined()
  })
})

describe('ticketPrefixesOf', () => {
  it('reads team prefixes from session names', () => {
    expect(ticketPrefixesOf([{ task: 'ABC-9355' }, { task: 'BE-30' }, { task: 'fix-login' }, { task: undefined }, { task: 'abc-1' }])).toEqual(['ABC', 'BE'])
  })
})
