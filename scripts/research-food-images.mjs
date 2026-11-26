import { mkdir, readFile, writeFile } from 'node:fs/promises'

const queries = {
  apple: 'red apple fruit',
  banana: 'banana fruit peeled',
  orange: 'orange fruit peeled',
  mango: 'mango fruit cut',
  papaya: 'papaya fruit cut',
  guava: 'guava fruit cut',
  watermelon: 'watermelon slices',
  grapes: 'table grapes fruit',
  pineapple: 'pineapple sliced',
  strawberry: 'strawberry fruit',
  pomegranate: 'pomegranate arils',
  avocado: 'avocado cut',
  'carrot-raw': 'raw carrots',
  'carrot-boiled': 'boiled carrots',
  'broccoli-raw': 'raw broccoli',
  'broccoli-boiled': 'boiled broccoli',
  'spinach-raw': 'spinach leaves',
  'spinach-boiled': 'cooked spinach',
  tomato: 'red tomato fruit',
  cucumber: 'cucumber sliced',
  onion: 'onion bulb',
  'potato-raw': 'raw potato',
  'potato-boiled': 'boiled peeled potatoes',
  'sweet-potato': 'baked sweet potato',
  cauliflower: 'cauliflower',
  peas: 'cooked green peas',
  'chicken-breast-raw': 'raw chicken breast',
  'chicken-breast-roast': 'roasted chicken breast',
  'chicken-thigh-raw': 'raw chicken thigh',
  'chicken-thigh-roast': 'roasted chicken thigh',
  'chicken-bone-raw': 'raw chicken drumstick',
  'chicken-bone-roast': 'roasted chicken drumstick',
  'salmon-raw': 'raw Atlantic salmon fillet',
  'salmon-cooked': 'baked salmon fillet',
  'tilapia-raw': 'raw tilapia fillet',
  'tilapia-cooked': 'baked tilapia fillet',
  'tilapia-bone-raw': 'whole tilapia fish',
  'tilapia-bone-cooked': 'baked whole tilapia',
  'cod-raw': 'raw cod fillet',
  'cod-cooked': 'baked cod fillet',
  'goat-raw': 'raw goat meat',
  'goat-cooked': 'roasted goat meat',
  'goat-bone-raw': 'raw goat meat bone',
  'goat-bone-cooked': 'roasted goat meat bone',
  'sheep-raw': 'raw mutton meat',
  'sheep-cooked': 'roasted mutton',
  'sheep-bone-raw': 'raw mutton bone',
  'sheep-bone-cooked': 'roasted mutton bone',
  'egg-raw': 'raw egg cracked',
  'egg-boiled': 'hard boiled eggs',
  'egg-poached': 'poached egg',
  'egg-fried': 'fried egg',
  'egg-scrambled': 'scrambled eggs',
  'egg-omelet': 'plain omelette',
  'egg-white': 'raw egg white',
  'egg-yolk': 'raw egg yolk',
  'rice-dry': 'uncooked white rice grains',
  'rice-cooked': 'cooked white rice',
  'lentils-cooked': 'cooked lentils',
  'chickpeas-cooked': 'boiled chickpeas',
}

const directory = new URL('../backups/food-research/', import.meta.url)
await mkdir(directory, { recursive: true })
const filename = new URL('image-candidates.json', directory)
let candidates = {}
try {
  candidates = JSON.parse(await readFile(filename, 'utf8'))
} catch {}

for (const [key, query] of Object.entries(queries)) {
  if (!candidates[key]) {
    const url = new URL('https://commons.wikimedia.org/w/api.php')
    url.search = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: `${query} filetype:bitmap`,
      gsrnamespace: '6',
      gsrlimit: '3',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiurlwidth: '640',
      format: 'json',
    }).toString()
    const response = await fetch(url, {
      headers: { 'User-Agent': 'FitnessReference/1.0 (food image attribution research)' },
      signal: AbortSignal.timeout(30000),
    })
    if (!response.ok) throw new Error(`${key}: HTTP ${response.status}`)
    const result = await response.json()
    candidates[key] = Object.values(result.query?.pages ?? {})
      .sort((left, right) => left.index - right.index)
      .map((page) => ({ title: page.title, pageId: page.pageid, ...page.imageinfo[0] }))
    await writeFile(filename, JSON.stringify(candidates, null, 2))
  }
  console.log(`${key}: ${candidates[key].map((entry) => entry.title).join(' | ') || 'NO MATCH'}`)
}
