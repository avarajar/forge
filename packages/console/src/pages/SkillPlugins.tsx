import { type FunctionComponent } from 'preact'
import { useState, useEffect, useRef } from 'preact/hooks'
import { ActionButton, showToast } from '@forge-dev/ui'
import type { FoundPlugin, PluginEntry, PluginInstall, PluginSearch } from '@forge-dev/core'
import { PaneHeader } from '../components/PaneHeader.js'
import { RunCommand } from '../components/RunCommand.js'
import { Field } from '../components/Field.js'
import { VoiceTextarea } from '../components/VoiceButton.js'
import { loadPlugins, pluginPath, plugins, runPluginCommand } from '../hooks/usePlugins.js'
import { pluginAreas } from '../config/plugins.js'


// source: where the search found it, when no account knows its plugin list yet
async function installPlugin(id: string, name: string, account: string, source?: string): Promise<void> {
  if (!await runPluginCommand('/api/skills/plugins/install', { id, account, ...(source ? { source } : {}) })) return
  showToast(`${name} installed in ${account} · applies to new sessions`, 'success')
  await loadPlugins().catch(() => {})
}

export const matchingSkills = (p: PluginEntry, q: string) =>
  q ? p.skills.filter(s => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)) : p.skills

/* ── Rail ── */

const groupLabel = { padding: '6px 11px', fontSize: '11px', fontWeight: 600, color: 'var(--ink-3)' } as const

// plugins without a version are pinned to a commit
const shortVersion = (v: string) => /^[0-9a-f]{12,}$/.test(v) ? v.slice(0, 7) : v

// the newest version any account could move to, when one can
const pendingUpdate = (p: PluginEntry) => p.installs.find(i => i.update)?.latest

export const PluginRailGroup: FunctionComponent<{
  list: PluginEntry[]
  query: string
  selected: string | null
  onSelect: (id: string) => void
}> = ({ list, query, selected, onSelect }) => {
  const shown = list.filter(p => !query || matchingSkills(p, query).length > 0 || p.name.toLowerCase().includes(query))
  if (list.length === 0) return null
  if (shown.length === 0) return <p style={{ padding: '12px', fontSize: '12.5px', color: 'var(--ink-2)' }}>No plugin matches.</p>
  // one group per marketplace: a hub such as meridian-plugin-hub ships several plugins
  const groups = new Map<string, PluginEntry[]>()
  for (const p of shown) groups.set(p.marketplace, [...(groups.get(p.marketplace) ?? []), p])
  return (
    <>
      {[...groups].map(([marketplace, members]) => (
        <div key={marketplace} style={{ marginBottom: '8px' }}>
          <p class="truncate" style={groupLabel}>{marketplace}</p>
          {members.map(p => {
            const on = selected === p.id
            const next = pendingUpdate(p)
            const versions = [...new Set(p.installs.map(i => shortVersion(i.version)))].join(' · ')
            return (
              <button
                key={p.id}
                type="button"
                aria-current={on ? 'true' : undefined}
                class="block w-full text-left cursor-pointer transition-all duration-180 ease-spring hover:bg-elev"
                style={{ padding: '9px 11px', marginBottom: '4px', borderRadius: '11px', border: `1px solid ${on ? 'var(--hair)' : 'transparent'}`, background: on ? 'var(--card)' : 'transparent', boxShadow: on ? 'var(--shadow-s)' : 'none', color: 'var(--ink)' }}
                onClick={() => onSelect(p.id)}
              >
                <span class="flex items-center" style={{ gap: '8px' }}>
                  <span class="i-lucide-package shrink-0" style={{ width: '13px', height: '13px', color: 'var(--ink-3)' }} />
                  <span class="flex-1 min-w-0 truncate" style={{ fontSize: '13px', fontWeight: 600 }}>{p.name}</span>
                  {next && <span class="mono shrink-0" title={`Update to ${next} available`} style={{ fontSize: '10.5px', fontWeight: 600, padding: '1px 6px', borderRadius: '6px', color: 'var(--orange)', background: 'color-mix(in srgb, var(--orange) 18%, transparent)' }}>↑ {next}</span>}
                </span>
                <span class="flex items-center" style={{ gap: '8px', marginTop: '2px', paddingLeft: '21px', fontSize: '11.5px', color: 'var(--ink-3)' }}>
                  <span class="mono truncate" style={{ maxWidth: '150px' }}>{versions}</span>
                  <span>·</span>
                  <span class="shrink-0">{p.skills.length === 1 ? '1 skill' : `${p.skills.length} skills`}</span>
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </>
  )
}

/* ── Pane ── */

const sectionTitle = { fontSize: '12px', fontWeight: 600, color: 'var(--ink-2)', margin: '0 0 8px' }
const rowStyle = { gap: '10px', padding: '9px 12px', borderRadius: '11px', border: '1px solid var(--hair)', background: 'var(--card)' }

const AccountRow: FunctionComponent<{ plugin: PluginEntry; install: PluginInstall }> = ({ plugin, install }) => {
  const [busy, setBusy] = useState<'update' | 'uninstall' | null>(null)
  const label = install.scope === 'global' ? 'global' : install.scopeRef

  const runUpdate = async () => {
    setBusy('update')
    const result = await runPluginCommand<{ version?: string }>(`${pluginPath(plugin.id)}/update`, { scope: install.scope, scopeRef: install.scopeRef })
    setBusy(null)
    if (!result) return
    showToast(`${plugin.name} ${result.version ?? ''} · applies to new sessions`, 'success')
    void loadPlugins().catch(() => {})
  }

  const runUninstall = async () => {
    if (!confirm(`Uninstall ${plugin.name} from ${label}?`)) return
    setBusy('uninstall')
    const result = await runPluginCommand(`${pluginPath(plugin.id)}/uninstall`, { scope: install.scope, scopeRef: install.scopeRef })
    setBusy(null)
    if (!result) return
    showToast(`${plugin.name} uninstalled from ${label} · applies to new sessions`, 'success')
    await loadPlugins().catch(() => {})
  }

  // latest comes from the account's marketplace clone; Update refreshes the clone first, so it also catches newer releases
  const status = install.update
    ? { text: `${install.latest} available`, color: 'var(--orange)' }
    : install.latest ? { text: 'up to date', color: 'var(--green)' } : { text: 'version not published', color: 'var(--ink-3)' }

  return (
    <div class="flex items-center" style={rowStyle}>
      <span class="flex-1 min-w-0 truncate" style={{ fontSize: '13px', fontWeight: 600 }}>{label}</span>
      <span class="mono" style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>{install.version}</span>
      <span style={{ fontSize: '11.5px', color: status.color }}>{status.text}</span>
      <span style={{ fontSize: '11.5px', color: install.enabled ? 'var(--green)' : 'var(--ink-3)' }}>{install.enabled ? 'on' : 'off'}</span>
      <ActionButton
        label={busy === 'update' ? 'Updating…' : install.update ? `Update to ${install.latest}` : 'Check & update'}
        variant={install.update ? 'primary' : 'secondary'}
        size="sm"
        loading={busy === 'update'}
        disabled={busy !== null}
        onClick={runUpdate}
      />
      <ActionButton
        label={busy === 'uninstall' ? 'Uninstalling…' : 'Uninstall'}
        variant="secondary"
        size="sm"
        loading={busy === 'uninstall'}
        disabled={busy !== null}
        onClick={runUninstall}
      />
    </div>
  )
}

const MissingRow: FunctionComponent<{ plugin: PluginEntry; account: string }> = ({ plugin, account }) => {
  const [busy, setBusy] = useState(false)
  const install = async () => {
    setBusy(true)
    await installPlugin(plugin.id, plugin.name, account)
    setBusy(false)
  }
  return (
    <div class="flex items-center" style={rowStyle}>
      <span class="flex-1" style={{ fontSize: '13px', color: 'var(--ink-2)' }}>{account}</span>
      <span style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>not installed</span>
      <ActionButton label={busy ? 'Installing…' : 'Install'} variant="secondary" size="sm" loading={busy} onClick={install} />
    </div>
  )
}

export const PluginSkillView: FunctionComponent<{ plugin: PluginEntry; name: string; onBack: () => void }> = ({ plugin, name, onBack }) => {
  const [content, setContent] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setContent(null)
    setFailed(false)
    fetch(`${pluginPath(plugin.id)}/skills/${encodeURIComponent(name)}`)
      .then(r => r.ok ? r.json() as Promise<{ content: string }> : Promise.reject(new Error('not found')))
      .then(d => { if (!cancelled) setContent(d.content) })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [plugin.id, name])

  return (
    <>
      <PaneHeader title={name} sub={`${plugin.name} · read-only`}>
        <ActionButton label="Back" variant="secondary" size="sm" onClick={onBack} />
      </PaneHeader>
      <div class="flex-1 min-h-0 overflow-auto" style={{ padding: '12px 20px 20px' }}>
        <p style={{ fontSize: '12.5px', color: 'var(--ink-2)', margin: '0 0 10px' }}>Comes from the plugin. To change it, propose the change in the repository.</p>
        {failed ? (
          <p style={{ fontSize: '13px', color: 'var(--ink-2)' }}>Skill not found.</p>
        ) : content === null ? (
          <p style={{ fontSize: '13px', color: 'var(--ink-2)' }}>Loading skill…</p>
        ) : (
          <pre class="mono" style={{ margin: 0, padding: '14px 16px', borderRadius: '14px', border: '1px solid var(--hair)', background: 'var(--card)', fontSize: '12.5px', lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', boxShadow: 'var(--shadow-s)' }}>{content}</pre>
        )}
      </div>
    </>
  )
}

export const PluginPane: FunctionComponent<{
  plugin: PluginEntry
  accounts: string[]
  query: string
  onSelectSkill: (name: string) => void
  onPropose?: () => void
}> = ({ plugin, accounts, query, onSelectSkill, onPropose }) => {
  const installed = new Set(plugin.installs.map(i => i.scopeRef))
  const missing = accounts.filter(a => !installed.has(a))
  return (
    <>
      <PaneHeader title={plugin.name} sub={plugin.repo ? `${plugin.repo} · Claude Code only` : 'Claude Code only'}>
        {plugin.repo && (
          <a href={`https://github.com/${plugin.repo}`} target="_blank" rel="noreferrer" style={{ fontSize: '12.5px', color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: '2px' }}>GitHub</a>
        )}
        {plugin.project && onPropose && <ActionButton label="Propose a skill" variant="primary" size="sm" onClick={onPropose} />}
      </PaneHeader>
      <div class="flex-1 min-h-0 overflow-auto">
        <div class="flex flex-col" style={{ padding: '16px 20px 24px', gap: '18px', maxWidth: '720px' }}>
          {plugin.description && <p style={{ fontSize: '13px', color: 'var(--ink-2)', margin: 0 }}>{plugin.description}</p>}
          {!plugin.project && plugin.repo && (
            <p style={{ fontSize: '12.5px', color: 'var(--ink-3)', margin: 0 }}>Register <span class="mono">{plugin.repo}</span> as a CW project to propose skills.</p>
          )}
          <section>
            <h3 style={sectionTitle}>Accounts · versions</h3>
            <div class="flex flex-col" style={{ gap: '6px' }}>
              {plugin.installs.map(i => <AccountRow key={`${i.scope}/${i.scopeRef}`} plugin={plugin} install={i} />)}
              {missing.map(a => <MissingRow key={a} plugin={plugin} account={a} />)}
            </div>
          </section>
          {plugin.commands.length > 0 && (
            <section>
              <h3 style={sectionTitle}>Commands ({plugin.commands.length})</h3>
              <div class="flex flex-col" style={{ gap: '4px' }}>
                {plugin.commands.map(c => (
                  <div key={c.name} class="flex items-center" style={{ gap: '10px', padding: '8px 11px' }}>
                    <span class="mono shrink-0" style={{ fontSize: '12.5px', fontWeight: 600 }}>{c.name}{c.argumentHint ? ` ${c.argumentHint}` : ''}</span>
                    <span class="flex-1 min-w-0 truncate" style={{ fontSize: '12px', color: 'var(--ink-2)' }}>{c.description}</span>
                    <RunCommand command={c.argumentHint ? `${c.name} ${c.argumentHint}` : c.name} plugin={plugin.name} />
                  </div>
                ))}
              </div>
            </section>
          )}
          <section>
            <h3 style={sectionTitle}>Skills ({plugin.skills.length})</h3>
            {plugin.skills.length === 0 && (
              <p style={{ fontSize: '12.5px', color: 'var(--ink-3)', margin: 0 }}>No skills: this plugin brings MCP servers, commands or hooks.</p>
            )}
            <div class="flex flex-col" style={{ gap: '4px' }}>
              {matchingSkills(plugin, query).map(s => (
                <div key={s.name} class="flex items-center hover:bg-elev" style={{ gap: '10px', paddingRight: '11px', borderRadius: '10px' }}>
                  <button
                    type="button"
                    class="flex flex-1 min-w-0 items-center text-left cursor-pointer"
                    style={{ gap: '10px', padding: '8px 11px', border: 0, background: 'transparent', color: 'var(--ink)' }}
                    onClick={() => onSelectSkill(s.name)}
                  >
                    <span class="shrink-0" style={{ fontSize: '13px', fontWeight: 600 }}>{s.name}</span>
                    <span class="flex-1 min-w-0 truncate" style={{ fontSize: '12px', color: 'var(--ink-2)' }}>{s.description}</span>
                    <span class="i-lucide-chevron-right shrink-0" style={{ width: '13px', height: '13px', color: 'var(--ink-3)' }} />
                  </button>
                  {/* a skill takes free text after its name, so with no hint the input stays optional */}
                  {s.command && <RunCommand command={`${s.command} ${s.argumentHint ?? '[what to do]'}`} plugin={plugin.name} />}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  )
}

/* ── Add a plugin ── */

// a GitHub link for an owner/repo source; other sources (URLs, paths) are shown as they are
const githubUrl = (source: string) => /^[\w.-]+\/[\w.-]+$/.test(source) ? `https://github.com/${source}` : undefined

const SEARCH_DELAY_MS = 350

export const PluginBrowser: FunctionComponent<{ accounts: string[] }> = ({ accounts }) => {
  const [picked, setPicked] = useState('')
  const account = accounts.includes(picked) ? picked : accounts[0] ?? ''
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<PluginSearch | null>(null)
  const [searching, setSearching] = useState(false)
  const [installing, setInstalling] = useState<string | null>(null)
  const latest = useRef(0)

  useEffect(() => {
    const ticket = ++latest.current
    setSearching(true)
    const timer = setTimeout(() => {
      fetch(`/api/skills/plugins/find?q=${encodeURIComponent(query.trim())}`)
        .then(async res => {
          if (!res.ok) throw new Error('search failed')
          const body = await res.json() as PluginSearch
          if (ticket === latest.current) setResult(body)
        })
        .catch(() => { if (ticket === latest.current) showToast('Plugin search failed', 'error') })
        .finally(() => { if (ticket === latest.current) setSearching(false) })
    }, query.trim() ? SEARCH_DELAY_MS : 0)
    return () => clearTimeout(timer)
  }, [query])

  const installed = new Set((plugins.value ?? []).flatMap(p => p.installs.some(i => i.scope === 'account' && i.scopeRef === account) ? [p.id] : []))
  const found = result?.plugins ?? []

  const install = async (p: FoundPlugin) => {
    setInstalling(p.id)
    await installPlugin(p.id, p.name, account, p.source)
    setInstalling(null)
  }

  const heading = !result ? '' : result.query === 'all'
    ? 'Plugins your accounts already know. Paste something above to look further.'
    : result.query === 'repo' ? `Plugins in ${result.repo}`
    : found.length ? `${found.length} plugin${found.length === 1 ? '' : 's'} found` : ''

  return (
    <>
      <PaneHeader title="Add a plugin" sub={account ? `Claude Code only · installs into ${account}` : 'Claude Code only'} />
      <div class="flex-1 min-h-0 overflow-auto flex flex-col" style={{ padding: '14px 20px 20px', gap: '8px' }}>
        <div class="flex flex-col" style={{ gap: '10px', maxWidth: '640px', marginBottom: '6px' }}>
          {accounts.length === 0 && <p style={{ fontSize: '13px', color: 'var(--ink-2)', margin: 0 }}>Plugins install into a CW account. Add one in Accounts first.</p>}
          <div class="flex" style={{ gap: '8px' }}>
            <input
              class="field flex-1"
              type="search"
              aria-label="Find a plugin"
              autoFocus
              value={query}
              placeholder="Paste a GitHub link, owner/repo or /plugin command, or type a name"
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            />
            {accounts.length > 1 && (
              <select class="field" style={{ width: 'auto' }} aria-label="Account" value={account} onChange={(e) => setPicked((e.target as HTMLSelectElement).value)}>
                {accounts.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            )}
          </div>
          <p style={{ fontSize: '12px', color: 'var(--ink-3)', margin: 0, minHeight: '16px' }}>
            {searching && query.trim() ? 'Looking in your accounts and on GitHub…' : heading}
          </p>
        </div>
        {result?.note && <p style={{ fontSize: '13px', color: 'var(--ink-2)', margin: 0 }}>{result.note}</p>}
        {result && !searching && found.length === 0 && !result.note && (
          <p style={{ fontSize: '13px', color: 'var(--ink-2)', margin: 0 }}>{result.query === 'all' ? 'None yet. Paste a GitHub link or type a name to find one.' : 'Nothing found. Try a GitHub link to the repository.'}</p>
        )}
        {found.map((p, i) => {
          const link = githubUrl(p.source)
          return (
            <div key={p.id} class="flex items-center" style={{ gap: '12px', padding: '11px 15px', borderRadius: '13px', background: 'var(--card)', border: '1px solid var(--hair)', boxShadow: 'var(--shadow-s)', animation: `riseIn .3s var(--ease) ${Math.min(i, 8) * 40}ms both` }}>
              <div class="flex-1 min-w-0">
                <div class="flex items-center min-w-0" style={{ gap: '8px' }}>
                  <span class="truncate" style={{ fontSize: '13.5px', fontWeight: 600 }}>{p.name}</span>
                  {p.category && <span class="mono shrink-0" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>{p.category}</span>}
                </div>
                {p.description && <div class="truncate" style={{ fontSize: '12px', color: 'var(--ink-2)' }} title={p.description}>{p.description}</div>}
                <div class="mono truncate" style={{ fontSize: '11px', color: 'var(--ink-3)', marginTop: '2px' }}>
                  {link ? <a href={link} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{p.source}</a> : p.source}
                </div>
              </div>
              {installed.has(p.id)
                ? <span style={{ fontSize: '12px', color: 'var(--green)' }}>Installed</span>
                : <ActionButton label={installing === p.id ? 'Installing…' : 'Install'} variant="secondary" size="sm" loading={installing === p.id} disabled={installing !== null || !account} onClick={() => install(p)} />}
            </div>
          )
        })}
      </div>
    </>
  )
}

/* ── Propose a skill ── */

export const ProposeSkill: FunctionComponent<{
  plugin: PluginEntry
  accounts: string[]
  onSubmit: (text: string, area: string | undefined, account: string) => Promise<void>
  onCancel: () => void
}> = ({ plugin, accounts, onSubmit, onCancel }) => {
  const areas = pluginAreas(plugin)
  // the session only edits the repository and does not need the plugin installed, so every CW
  // account is offered; default to one that already has this plugin installed, if any
  const installedAccounts = plugin.installs.filter(i => i.scope === 'account').map(i => i.scopeRef)
  const defaultAccount = accounts.find(a => installedAccounts.includes(a)) ?? accounts[0] ?? ''
  const [text, setText] = useState('')
  const [area, setArea] = useState(areas[0] ?? '')
  const [account, setAccount] = useState(defaultAccount)
  const [starting, setStarting] = useState(false)

  const submit = async () => {
    setStarting(true)
    try {
      await onSubmit(text.trim(), areas.length > 1 ? area : undefined, account)
    } finally {
      setStarting(false)
    }
  }

  return (
    <>
      <PaneHeader title="Propose a skill" sub={`${plugin.repo ?? plugin.name} · project ${plugin.project ?? ''}`} />
      <div class="flex-1 min-h-0 overflow-auto">
        <div class="flex flex-col" style={{ padding: '16px 20px 24px', gap: '14px', maxWidth: '560px' }}>
          <p style={{ fontSize: '12.5px', color: 'var(--ink-2)', margin: 0 }}>
            Starts a task in <span class="mono">{plugin.project}</span> that writes the skill and opens a pull request for review.
          </p>
          <Field label="What the skill does and when to use it">
            <VoiceTextarea rows={4} placeholder="Summarize a release's merged PRs into notes when someone asks for a changelog" target="the proposal" value={text} onValue={setText} />
          </Field>
          {areas.length > 1 && (
            <Field label="Area">
              <select class="field" value={area} onChange={(e) => setArea((e.target as HTMLSelectElement).value)}>
                {areas.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </Field>
          )}
          {accounts.length > 0 && (
            <Field label="Account">
              <select class="field" value={account} onChange={(e) => setAccount((e.target as HTMLSelectElement).value)}>
                {accounts.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </Field>
          )}
          <div class="flex flex-wrap" style={{ gap: '8px' }}>
            <ActionButton label={starting ? 'Starting…' : 'Start task'} variant="primary" loading={starting} disabled={!text.trim() || !account} onClick={submit} />
            <ActionButton label="Cancel" variant="secondary" onClick={onCancel} />
          </div>
        </div>
      </div>
    </>
  )
}
