import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { mission, seed, chapters } from '../src/learn.js'
for (let i = 0; i < chapters.length * 5; i++)
  test(mission(i, seed()).title, () => {
    for (let k = 0; k < 4; k++) {
      const m = mission(i, seed())
      assert.deepEqual(m, mission(i, m.id))
      const cwd = mkdtempSync(join(tmpdir(), 'shaughvm-'))
      const bash = (body) => spawnSync('bash', ['-c', body], { cwd, encoding: 'utf8', timeout: 5000 })
      try {
        assert.equal(bash(m.setup).status, 0)
        const check = m.check
          .replaceAll('stat -c %a', 'stat ' + (process.platform === 'darwin' ? '-f %Lp' : '-c %a'))
          .replaceAll('timeout 3 bash', 'bash')
        assert.notEqual(bash(check).status, 0)
        bash(m.solution.replace('sed -i ', process.platform === 'darwin' ? "sed -i '' " : 'sed -i '))
        assert.equal(bash(check).status, 0)
      } finally {
        rmSync(cwd, { recursive: true })
      }
    }
  })

test('checks the result of alternate solutions without matching command histories', () => {
  const id = '1ead4eb6eeca60d9e13a92049382823f'
  for (const [index, answer] of [
    [0, 'printf "%s" ' + mission(0, id).goal.split(' ')[3] + ' > signal.txt'],
    [5, 'cp .*-* answer.txt'],
    [25, 'grep -c "^WARN" radio.log > count.txt'],
    [40, 'tar cf - payload | gzip > cargo.tar.gz'],
  ]) {
    const m = mission(index, id),
      cwd = mkdtempSync(join(tmpdir(), 'shaughvm-alt-'))
    try {
      const result = spawnSync('bash', ['-c', m.setup + '\n' + answer + '\n' + m.check], {
        cwd,
        encoding: 'utf8',
        timeout: 5000,
      })
      assert.equal(result.status, 0, result.stderr)
    } finally {
      rmSync(cwd, { recursive: true })
    }
  }
})
