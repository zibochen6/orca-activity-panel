import { execFile } from 'node:child_process'
import { access } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { groupLatestTurn, observeCalls } from './activity.mjs'

const exec = promisify(execFile)
const official = '/Applications/Orca.app/Contents/Resources/bin/orca'
const sessionId = /^(?:orca_session_id:)?[a-z0-9][a-z0-9_-]{0,127}$/i

async function findCli() {
  for (const path of [official, join(homedir(), 'Applications/Orca.app/Contents/Resources/bin/orca')]) {
    try {
      await access(path)
      return path
    } catch {}
  }
  return 'orca'
}

async function readCli(args) {
  const env = { ...process.env }
  for (const key of ['ORCA_CLI_COMMAND', 'ORCA_ENVIRONMENT', 'ORCA_PAIRING_CODE', 'ORCA_CLI_HANDOFF']) {
    delete env[key]
  }
  // Orca injects the owning profile into managed processes when available.
  const { stdout } = await exec(await findCli(), ['agent', ...args, '--environment', 'local', '--json'], {
    env, timeout: 4500, maxBuffer: 1024 * 1024
  })
  const data = JSON.parse(stdout)
  if (!data.ok) throw new Error('Orca CLI could not read the local session.')
  return data.result
}

export default function activate(orca) {
  const snapshots = new Map()
  orca.panels.handle('activity.sessions', async () => {
    try {
      const { agents } = await readCli(['list'])
      return {
        sessions: agents
          .filter((a) => a.agent === 'codex' && a.kind === 'chat' && a.hostId === 'local' && sessionId.test(a.orcaSessionId))
          .map((a) => ({ id: a.orcaSessionId, title: a.title, workspace: a.workspace, state: a.state }))
      }
    } catch {
      return { error: '无法连接本机 Orca CLI。请确认正式 Orca 正在运行。' }
    }
  })
  orca.panels.handle('activity.read', async ({ id } = {}) => {
    if (typeof id !== 'string' || !sessionId.test(id)) return { error: '请选择本机 Codex 会话。' }
    try {
      const result = await readCli(['read', id, '--limit', '100'])
      if (result.agent !== 'codex' || result.kind !== 'chat') return { error: '此会话不是 Codex 原生 Chat。' }
      const group = observeCalls(snapshots.get(id), groupLatestTurn(result), Date.now())
      snapshots.delete(id)
      snapshots.set(id, group)
      if (snapshots.size > 32) snapshots.delete(snapshots.keys().next().value)
      return { calls: group.calls, awaiting: group.awaiting, working: result.state === 'working', partial: group.partial }
    } catch {
      return { error: '暂时无法读取会话。' }
    }
  })
}
