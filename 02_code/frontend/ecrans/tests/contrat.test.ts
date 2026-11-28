// Lit les exemples de 02_code/contrat/ (les mêmes que ContratTest côté Java)
// et compare leurs clés aux types de app/types/contrat.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { MESSAGE_KEYS } from '../app/types/contrat.ts'

const dir = new URL('../../../contrat/', import.meta.url)
const files = readdirSync(dir).filter((f) => f.endsWith('.json'))

test('chaque type de message a son exemple, et rien de plus', () => {
  assert.deepEqual(files.map((f) => f.slice(0, -5)).sort(), Object.keys(MESSAGE_KEYS).sort())
})

for (const f of files) {
  test(f, () => {
    const msg = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
    assert.equal(msg.type, f.slice(0, -5))
    const keys = MESSAGE_KEYS[msg.type as keyof typeof MESSAGE_KEYS]
    assert.deepEqual(Object.keys(msg).sort(), Object.keys(keys).sort())
  })
}
