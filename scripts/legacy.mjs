// Build the read-only fallback from a pristine copy of the January 2026 image.
// Only the blocks needed to traverse the shipped /home/user are retained.
import { homeFiles } from '../src/legacy.js'
import { open, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
const fd = await open(process.argv[2], 'r')
const blocks = {}
try {
  const { files } = await homeFiles(async (n) => {
    const data = Buffer.alloc(4096)
    if ((await fd.read(data, 0, 4096, n * 4096)).bytesRead !== 4096) throw Error('Short read')
    blocks[n] = data.toString('base64')
    return data
  })
  console.log(Object.keys(files).length, 'entries', Object.keys(blocks).length, 'blocks')
  await writeFile('public/legacy-home.bin', gzipSync(JSON.stringify(blocks)))
} finally {
  await fd.close()
}
