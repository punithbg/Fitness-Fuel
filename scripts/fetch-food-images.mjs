import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'

const selections = {
  apple: 'Red Apple.jpg',
  banana: 'Banana-Single.jpg',
  orange: 'Orange-Whole-&-Split.jpg',
  mango: 'Mango and cross sections.jpg',
  papaya: 'Papaya cut half.jpg',
  guava: 'Guava ID.jpg',
  watermelon: 'Slices of watermelon.jpg',
  grapes: 'Grapes05.jpg',
  pineapple: 'Pineapple (sliced).jpg',
  strawberry: 'FraiseFruitPhoto.jpg',
  pomegranate: 'Pomegranate fruit - whole and piece with arils.jpg',
  avocado: 'Avocado with cross section edit.jpg',
  'carrot-raw': 'Carrot.jpg',
  'broccoli-raw': 'Broccoli and cross section edit.jpg',
  'spinach-raw': 'Spinach leaves.jpg',
  tomato: 'Tomato je.jpg',
  cucumber: 'Cucumber and cross section.jpg',
  onion: 'Onion on White.JPG',
  cauliflower: 'Cauliflower.JPG',
}
const overrides = {
  'Mango and cross sections.jpg': 'Fir0002',
  'Avocado with cross section edit.jpg': 'Muhammad Mahdi Karim',
  'Broccoli and cross section edit.jpg': 'Fir0002',
  'Pomegranate fruit - whole and piece with arils.jpg': 'Fir0002',
  'Cucumber and cross section.jpg': 'Fir0002',
}
const destination = new URL('../public/data/foods/', import.meta.url)
const cache = new URL('../backups/food-research/curated-image-metadata.json', import.meta.url)
await mkdir(new URL('images/', destination), { recursive: true })
let data
try {
  data = JSON.parse(await readFile(cache, 'utf8'))
  if (
    Object.values(selections).some(
      (title) => !Object.values(data.query.pages).some((page) => page.title === `File:${title}`),
    )
  )
    throw new Error('Photo selection changed')
} catch {
  const url = new URL('https://commons.wikimedia.org/w/api.php')
  url.search = new URLSearchParams({
    action: 'query',
    titles: Object.values(selections)
      .map((title) => `File:${title}`)
      .join('|'),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '640',
    format: 'json',
  }).toString()
  const response = await fetch(url, {
    headers: { 'User-Agent': 'FitnessReference/1.0 (food image attribution research)' },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`Commons metadata HTTP ${response.status}`)
  data = await response.json()
  if (!data.query?.pages) throw new Error('Missing Commons file metadata')
  await writeFile(cache, JSON.stringify(data, null, 2))
}
const manifest = {}
let previous = {}
try {
  previous = JSON.parse(await readFile(new URL('sources.json', destination), 'utf8'))
} catch {}
for (const [key, title] of Object.entries(selections)) {
  const page = Object.values(data.query.pages).find((entry) => entry.title === `File:${title}`)
  const info = page?.imageinfo?.[0]
  if (!info) {
    console.log(`${key}: missing file, not published`)
    continue
  }
  const metadata = info.extmetadata
  const license = metadata.LicenseShortName?.value
  if (!/^(CC BY|CC0|Public domain|GFDL 1\.2)/.test(license ?? ''))
    throw new Error(`${key}: unsupported license ${license}`)
  const author =
    overrides[title] ??
    new JSDOM(metadata.Artist?.value ?? '').window.document.body.textContent
      .replace(/\s+/g, ' ')
      .trim()
  if (!author && metadata.AttributionRequired?.value === 'true')
    throw new Error(`${key}: author attribution missing`)
  const file = new URL(`images/${key}.jpg`, destination)
  let bytes
  try {
    if (previous[key]?.title !== page.title) throw new Error('Photo selection changed')
    bytes = await readFile(file)
  } catch {
    const response = await fetch(info.thumburl ?? info.url, { signal: AbortSignal.timeout(30000) })
    if (!response.ok) throw new Error(`${key}: image HTTP ${response.status}`)
    bytes = Buffer.from(await response.arrayBuffer())
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.length > 5 * 1024 * 1024)
    throw new Error(`${key}: invalid or oversized JPEG`)
  await writeFile(file, bytes)
  manifest[key] = {
    title: page.title,
    author: author || 'Author not specified in source metadata',
    source: info.descriptionurl,
    license,
    licenseUrl:
      license === 'GFDL 1.2'
        ? '/data/foods/GFDL-1.2.txt'
        : (metadata.LicenseUrl?.value ?? info.descriptionurl),
    image: `/data/foods/images/${key}.jpg`,
    original: info.url,
    changes: 'Wikimedia thumbnail; no additional image alterations.',
  }
  console.log(`${key}: ${title} | ${author} | ${license}`)
}
if (Object.values(manifest).some((entry) => entry.license === 'GFDL 1.2')) {
  const file = new URL('GFDL-1.2.txt', destination)
  try {
    await readFile(file)
  } catch {
    const response = await fetch(
      'https://raw.githubusercontent.com/spdx/license-list-data/main/text/GFDL-1.2-only.txt',
    )
    if (!response.ok) throw new Error('Could not retrieve required GFDL license text')
    await writeFile(file, await response.text())
  }
}
await writeFile(new URL('sources.json', destination), JSON.stringify(manifest, null, 2) + '\n')
await writeFile(
  new URL('../src/data/foods/images.json', import.meta.url),
  JSON.stringify(manifest, null, 2) + '\n',
)
console.log(
  `${Object.keys(manifest).length} food images downloaded; visual subject review still required.`,
)
