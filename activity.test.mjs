import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupLatestTurn, observeCalls } from './activity.mjs'

const message = (text) => ({ kind: 'message', role: 'user', text })
const tool = (name, state) => ({ kind: 'tool', name, state })

test('tracks only observed lifecycle intervals inside the latest turn', () => {
  const input = [message('old'), tool('old command', 'completed'), message('new')]
  const first = groupLatestTurn({ entries: [...input, tool('shell', 'running')] })
  const running = observeCalls(undefined, first, 1000)
  const end = groupLatestTurn({ entries: [...input, tool('shell', 'failed'), tool('read', 'completed')] })
  const ended = observeCalls(running, end, 4000)
  assert.deepEqual(ended.calls, [
    { name: 'shell', state: 'failed', start: 1000, end: 4000 },
    { name: 'read', state: 'completed' }
  ])
  const repeated = groupLatestTurn({ entries: [...input, tool('shell', 'failed'), message('new'), tool('shell', 'failed')] })
  assert.deepEqual(observeCalls(ended, repeated, 8000).calls, [{ name: 'shell', state: 'failed' }])
})
