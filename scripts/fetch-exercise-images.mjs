import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import {
  demonstrationRevision,
  demonstrationSources,
} from '../src/data/exercises/demonstrations.ts'

const revision = demonstrationRevision
const base = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${revision}`
const destination = new URL('../public/data/exercises/', import.meta.url)
const sources = []
let previous = []
try {
  previous = JSON.parse(await readFile(new URL('sources.json', destination), 'utf8')).sources
} catch {}

async function retrieve(path) {
  const response = await fetch(`${base}/${path}`, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  return response
}

for (const [exerciseId, source] of Object.entries(demonstrationSources)) {
  const saved = previous.find(
    (entry) =>
      entry.exerciseId === exerciseId &&
      entry.sourceId === source.sourceId &&
      entry.sourceName === source.sourceName &&
      entry.revision === revision,
  )
  const record = saved
    ? { ...saved, name: saved.sourceName }
    : await (await retrieve(`exercises/${source.sourceId}.json`)).json()
  if (record.name !== source.sourceName || record.images.length !== 2)
    throw new Error(`Source mismatch: ${exerciseId}`)
  const folder = new URL(`images/${source.sourceId}/`, destination)
  await mkdir(folder, { recursive: true })
  for (const [index, image] of record.images.entries()) {
    if (image !== `${source.sourceId}/${index}.jpg`)
      throw new Error(`Unexpected image path: ${image}`)
    let bytes
    try {
      bytes = await readFile(new URL(`${index}.jpg`, folder))
    } catch {
      const response = await retrieve(`exercises/${image}`)
      bytes = new Uint8Array(await response.arrayBuffer())
    }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error(`Not a JPEG: ${image}`)
    await writeFile(new URL(`${index}.jpg`, folder), bytes)
  }
  sources.push({
    exerciseId,
    ...source,
    revision,
    instructions: record.instructions,
    images: record.images,
  })
  console.log(`Downloaded ${exerciseId}`)
}
await writeFile(
  new URL('sources.json', destination),
  JSON.stringify(
    {
      source: 'https://github.com/yuhonas/free-exercise-db',
      revision,
      license: 'Unlicense',
      sources,
    },
    null,
    2,
  ) + '\n',
)
console.log(`${sources.length} image pairs saved to ${fileURLToPath(destination)}`)
