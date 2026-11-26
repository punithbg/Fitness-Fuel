import { mkdir, readFile, writeFile } from 'node:fs/promises'
import ExcelJS from 'exceljs'
import { unzipSync, strFromU8 } from 'fflate'
import { createServer } from 'vite'

export const foodDatasets = [
  {
    id: 'uk-cofid',
    name: 'UK CoFID 2021',
    url: 'https://assets.publishing.service.gov.uk/media/60538b91e90e07527df82ae4/McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx',
    license: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
  },
  {
    id: 'au-afcd',
    name: 'Australian Food Composition Database, release 3',
    url: 'https://www.foodstandards.gov.au/sites/default/files/2025-12/AFCD%20Release%203%20-%20Nutrient%20profiles.xlsx',
    license: 'https://www.foodstandards.gov.au/legal-policies/copyright',
  },
  {
    id: 'nz-concise',
    name: 'New Zealand Concise Tables, 14th edition',
    url: 'https://www.foodcomposition.co.nz/downloads/concise-14-edition.xlsx',
    license: 'https://www.foodcomposition.co.nz/terms',
  },
]

const cache = new URL('../backups/food-research/', import.meta.url)
await mkdir(cache, { recursive: true })

async function cached(filename, url) {
  const file = new URL(filename, cache)
  try {
    return await readFile(file)
  } catch {
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) })
    if (!response.ok) throw new Error(`${filename}: HTTP ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    await writeFile(file, bytes)
    return bytes
  }
}

const sourceRecords = {}
const numeric = (value) =>
  typeof value === 'number'
    ? value
    : typeof value === 'string' && /^\d+(\.\d+)?$/.test(value)
      ? Number(value)
      : null

for (const source of foodDatasets) {
  const bytes = await cached(`${source.id}.xlsx`, source.url)
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(bytes)
  const sheet =
    source.id === 'uk-cofid'
      ? workbook.getWorksheet('1.3 Proximates')
      : source.id === 'au-afcd'
        ? workbook.getWorksheet('All solids & liquids per 100 g')
        : workbook.worksheets[0]
  const header = sheet.getRow(source.id === 'au-afcd' ? 3 : 1).values
  const column = (pattern) =>
    header.findIndex((value) => pattern.test(String(value).replace(/\s+/g, ' ').trim()))
  const columns =
    source.id === 'uk-cofid'
      ? {
          calories: column(/^Energy \(kcal\)/),
          protein: column(/^Protein/),
          fat: column(/^Fat/),
          carbs: column(/^Carbohydrate/),
          sugar: column(/^Total sugars/),
          fiber: column(/AOAC/i),
        }
      : source.id === 'au-afcd'
        ? {
            calories: column(/^Energy with dietary fibre/),
            protein: column(/^Protein/),
            fat: column(/^Fat, total/),
            carbs: column(/^Available carbohydrate, without/),
            sugar: column(/^Total sugars/),
            fiber: column(/^Total dietary fibre/),
          }
        : {
            calories: column(/^Energy$/),
            protein: column(/^Protein/),
            fat: column(/^Fat$/),
            carbs: column(/^Carbohydrate, available/),
            sugar: column(/^Sugars/),
            fiber: column(/^Dietary fibre/),
          }
  if (Object.values(columns).some((index) => index < 1))
    throw new Error(`Missing nutrient column in ${source.id}: ${JSON.stringify(columns)}`)
  const records = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber < 4) return
    const values = row.values
    const recordId = values[1]
    const name = values[source.id === 'au-afcd' ? 4 : 2]
    if (typeof recordId !== 'string' || typeof name !== 'string' || !/\d/.test(recordId)) return
    if (source.id === 'nz-concise' && numeric(values[3]) !== 100) return
    const nutrients = Object.fromEntries(
      Object.entries(columns).map(([key, index]) => [key, values[index] ?? null]),
    )
    records.push({
      source: source.id,
      recordId,
      name,
      basis: 100,
      unit: 'g',
      nutrients,
      energyUnit: source.id === 'uk-cofid' ? 'kcal' : 'kJ',
      carbohydrateDefinition: 'Available carbohydrate; not equivalent to USDA total carbohydrate',
      url: source.url,
      sheet: sheet.name,
      row: rowNumber,
      derivation: source.id === 'au-afcd' ? values[3] : source.id === 'uk-cofid' ? values[6] : null,
    })
  })
  sourceRecords[source.id] = records
  console.log(
    `${source.id}: ${records.length} per-100-g records; columns ${JSON.stringify(columns)}`,
  )
}

const usdaUrl =
  'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip'
const archive = unzipSync(await cached('usda-sr.zip', usdaUrl), {
  filter: (file) => file.name.endsWith('.json'),
})
const usda = JSON.parse(strFromU8(Object.values(archive)[0])).SRLegacyFoods
if (!Array.isArray(usda)) throw new Error('USDA source format changed')
const nutrientNumbers = {
  calories: '208',
  protein: '203',
  carbs: '205',
  fat: '204',
  fiber: '291',
  sugar: '269',
}
sourceRecords['usda-sr'] = usda.map((record) => ({
  source: 'usda-sr',
  recordId: String(record.fdcId),
  name: record.description,
  basis: 100,
  unit: 'g',
  nutrients: Object.fromEntries(
    Object.entries(nutrientNumbers).map(([key, number]) => [
      key,
      record.foodNutrients.find((entry) => entry.nutrient.number === number)?.amount ?? null,
    ]),
  ),
  energyUnit: 'kcal',
  carbohydrateDefinition: 'Total carbohydrate by difference',
  url: `https://fdc.nal.usda.gov/food-details/${record.fdcId}/nutrients`,
}))
console.log(`usda-sr: ${sourceRecords['usda-sr'].length} records`)
const canadaUrl =
  'https://food-nutrition.canada.ca/api/canadian-nutrient-file/food/?lang=en&type=json'
const canadaResponse = JSON.parse((await cached('canada-foods.json', canadaUrl)).toString())
const canada = Array.isArray(canadaResponse) ? canadaResponse : canadaResponse.value
sourceRecords['ca-cnf'] = canada.map((record) => ({
  source: 'ca-cnf',
  recordId: String(record.food_code),
  name: record.food_description,
  basis: 100,
  unit: 'g',
  nutrients: null,
  url: `https://food-nutrition.canada.ca/cnf-fce/serving-portion?id=${record.food_code}`,
}))
console.log(`ca-cnf: ${sourceRecords['ca-cnf'].length} records`)

await writeFile(new URL('normalized-sources.json', cache), JSON.stringify(sourceRecords, null, 2))
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
const { starterFoods } = await server.ssrLoadModule('/src/data/foods/starter.ts')
await server.close()
const candidates = starterFoods.map((food) => {
  let term = food.name.split(/[ ,]/)[0].toLowerCase()
  if (food.category === 'Mutton') term = food.name.includes('goat') ? 'goat' : 'mutton'
  if (term === 'atlantic') term = 'salmon'
  if (term === 'white') term = 'rice'
  if (term === 'green') term = 'peas'
  if (term === 'sweet') term = 'sweet potato'
  if (term === 'pomegranate') term = 'pomegranate'
  const preparation =
    food.preparation === 'Raw'
      ? /raw|fresh|uncooked/i
      : food.preparation === 'Uncooked'
        ? /raw|dry|uncooked/i
        : /cooked|boiled|baked|roast|fried|poach|scrambl|omelet/i
  const words = food.name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(
      (word) =>
        word.length > 3 && !['with', 'without', 'whole', 'edible', 'boneless'].includes(word),
    )
  return {
    id: food.id,
    name: food.name,
    preparation: food.preparation,
    currentNutrients: food.nutrients,
    candidates: Object.fromEntries(
      Object.entries(sourceRecords).map(([source, records]) => [
        source,
        records
          .filter((record) => new RegExp(`\\b${term.replace(/s$/, '')}`, 'i').test(record.name))
          .map((record) => ({
            ...record,
            score:
              words.filter((word) => record.name.toLowerCase().includes(word)).length +
              (preparation.test(record.name) ? 3 : 0),
          }))
          .sort((left, right) => right.score - left.score)
          .slice(0, 4),
      ]),
    ),
  }
})
await writeFile(new URL('candidates.json', cache), JSON.stringify(candidates, null, 2))
console.log(
  `Wrote candidate records for ${candidates.length} foods. Candidates are not verified matches.`,
)
