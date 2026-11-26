const session = document.querySelector('#session')
const status = document.querySelector('#status')
const group = document.querySelector('#group')
const summary = document.querySelector('#summary')
const list = document.querySelector('#calls')
const refresh = document.querySelector('#refresh')
let timer
let generation = 0

const kinds = [
  [/^(read|list|ls)/i, 'read', '读取'], [/^(search|grep|glob)/i, 'search', '搜索'],
  [/^(edit|write|diff|apply_patch|fileChange)/i, 'edit', '编辑'],
  [/^(shell|exec|command|local_shell)/i, 'command', '命令'],
  [/^(web|browser)/i, 'web', '网页'], [/^mcp/i, 'mcp', 'MCP']
]
const toolKind = (name) => kinds.find(([pattern]) => pattern.test(name)) ?? [null, 'other', '其他']
const labels = { running: '运行中', failed: '失败', completed: '完成', interrupted: '已中断' }

function render(result) {
  status.textContent = result.error ?? (result.awaiting ? '等待确认或回答' :
    result.partial ? '此轮较长，显示最新记录' : result.working ? '本轮进行中' : '')
  if (result.error) { group.hidden = true; return }
  const { calls } = result
  group.hidden = calls.length === 0
  if (!calls.length && !status.textContent) status.textContent = '本轮暂无工具调用。'
  const counts = new Map()
  const failures = calls.filter((call) => call.state === 'failed').length
  list.replaceChildren(...calls.map((call) => {
    const [, style, label] = toolKind(call.name)
    counts.set(label, (counts.get(label) ?? 0) + 1)
    const row = document.createElement('li')
    const name = document.createElement('span')
    const meta = document.createElement('span')
    name.className = `name ${style}`
    name.textContent = call.name
    meta.className = 'meta'
    const elapsed = call.start === undefined ? null : Math.max(0, Math.floor(((call.end ?? Date.now()) - call.start) / 1000))
    meta.textContent = [labels[call.state] ?? '状态未知', elapsed === null ? null : `${elapsed} 秒`].filter(Boolean).join(' · ')
    row.append(name, meta)
    return row
  }))
  summary.textContent = [`${calls.length} 次调用`, ...Array.from(counts, ([label, count]) => `${label} ${count}`), failures ? `失败 ${failures}` : null].filter(Boolean).join(' · ')
}

async function update() {
  clearTimeout(timer)
  const current = ++generation
  if (!session.value || document.hidden) return
  try {
    const result = await orca.plugin.request('activity.read', { id: session.value }, { timeoutMs: 6000 })
    if (current === generation) render(result)
  } catch {
    if (current === generation) render({ error: '读取活动失败。' })
  }
  if (current === generation && !document.hidden) timer = setTimeout(update, 2000)
}

async function load() {
  clearTimeout(timer)
  const current = ++generation
  refresh.disabled = true
  try {
    const result = await orca.plugin.request('activity.sessions', {}, { timeoutMs: 6000 })
    if (current !== generation) return
    const selected = session.value
    session.replaceChildren(...(result.sessions ?? []).map((s) => {
      const option = document.createElement('option')
      option.value = s.id
      option.textContent = s.title || s.workspace || 'Codex 会话'
      return option
    }))
    session.value = [...session.options].some((o) => o.value === selected)
      ? selected
      : session.options[0]?.value ?? ''
    if (!session.value) render({ error: result.error ?? '还没有本机 Codex Chat。' })
    else await update()
  } catch {
    if (current === generation) render({ error: '无法加载本机会话。' })
  } finally {
    refresh.disabled = false
  }
}
session.addEventListener('change', () => { group.open = false; group.hidden = true; void update() })
refresh.addEventListener('click', load)
document.addEventListener('visibilitychange', () => { if (document.hidden) { generation++; clearTimeout(timer) } else void load() })
orca.on('theme', ({ colorScheme }) => { document.documentElement.style.colorScheme = colorScheme })
void load()
