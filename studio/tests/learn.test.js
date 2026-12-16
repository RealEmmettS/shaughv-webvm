import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {mission,seed,chapters} from '../src/learn.js'
for(const [i,chapter] of chapters.entries()) test(chapter,()=>{
  for(let k=0;k<4;k++){
    const m=mission(i,seed())
    assert.deepEqual(m,mission(i,m.id))
    const cwd=mkdtempSync(join(tmpdir(),'shaughvm-'))
    const bash=body=>spawnSync('bash',['-c',body],{cwd,encoding:'utf8',timeout:5000})
    try{
      assert.equal(bash(m.setup).status,0)
      const check=m.check.replace('stat -c %a','stat '+(process.platform==='darwin'?'-f %Lp':'-c %a')).replaceAll('timeout 3 bash','bash')
      assert.notEqual(bash(check).status,0)
      bash(m.solution.replace('sed -i ',process.platform==='darwin'?"sed -i '' ":'sed -i '))
      assert.equal(bash(check).status,0)
    }finally{rmSync(cwd,{recursive:true})}
  }
})
