import { createHash } from 'node:crypto'

export function groupLatestTurn(snapshot) {
  const entries = Array.isArray(snapshot.entries) ? snapshot.entries : []
  const index = entries.findLastIndex((entry) => entry.kind === 'message' && entry.role === 'user')
  const visible = entries.slice(index + 1)
  const calls = visible
    .filter((entry) => entry.kind === 'tool' && typeof entry.name === 'string')
    .map(({ name, state }) => ({ name, state }))
  return {
    key: index < 0 ? null : createHash('sha256').update(JSON.stringify([index, entries[index].text ?? ''])).digest('hex'),
    calls,
    awaiting: visible.some((e) => (e.kind === 'approval' || e.kind === 'question') && e.pending),
    partial: index < 0 && snapshot.limited === true
  }
}

export function observeCalls(previous, group, now) {
  const compatible =
    group.key !== null &&
    previous?.key === group.key &&
    previous.calls.length <= group.calls.length &&
    previous.calls.every((call, index) => call.name === group.calls[index].name &&
      (call.state === group.calls[index].state || call.state === 'running'))
  return {
    ...group,
    calls: group.calls.map((call, index) => {
      const prior = compatible ? previous.calls[index] : undefined
      const start = group.key === null ? undefined : prior?.start ?? (call.state === 'running' ? now : undefined)
      const end = prior?.end ?? (start !== undefined && call.state !== 'running' ? now : undefined)
      return { ...call, ...(start === undefined ? {} : { start }), ...(end === undefined ? {} : { end }) }
    })
  }
}
