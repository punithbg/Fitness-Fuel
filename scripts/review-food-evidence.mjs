import { readFile, stat, writeFile } from 'node:fs/promises'

const selected = {
  apple: ['14-319', 'F000110', 'L1153', '171688', '1696'],
  banana: ['14-318', 'F000262', 'L1101', '173944', '1704'],
  orange: ['14-327', 'F006277', 'L1182', '169097', '1722'],
  mango: ['14-378', 'F005299', 'L101', '169910', '1603'],
  watermelon: ['14-296', 'F005520', 'L1121', '167765', '1691'],
  grapes: ['14-350', 'F004260', 'L1018', '174683', '1718'],
  pineapple: ['14-376', 'F006702', 'L144', '169124', '1734'],
  strawberry: ['14-324', 'F008952', 'L1016', '167762', '1749'],
  avocado: ['14-386', 'F000162', 'L1159', '171705', '1511'],
  'carrot-raw': ['13-496', 'F002276', 'X1114', '170393', '2380'],
  'carrot-boiled': ['13-497', 'F002275', 'X1115', '170394', '2381'],
  'broccoli-raw': ['13-502', 'F001905', 'X1020', '170379', '2374'],
  'broccoli-boiled': ['13-503', 'F001900', 'X1022', '169967', '2375'],
  'spinach-raw': ['13-572', 'F008761', 'X1045', '168462', '2213'],
  'spinach-boiled': ['13-573', 'F008760', 'X1046', '168463', '2214'],
  tomato: ['13-517', 'F009193', 'X1213', '170457', '2460'],
  cucumber: ['13-523', 'F003320', 'X1052', '168409', '2363'],
  onion: ['13-499', 'F006225', 'X1130', '170000', '2401'],
  cauliflower: ['13-512', 'F002378', 'X1128', '169986', '2385'],
  'egg-raw': ['12-937', 'F003729', 'G1016', '171287', '125'],
  'egg-boiled': ['12-940', 'F003721', 'G1021', '173424', '130'],
  'egg-poached': ['12-943', 'F003725', 'G1022', '172186', '132'],
  'egg-white': ['12-938', 'F003706', 'G1025', '172183', '126'],
  'egg-yolk': ['12-939', 'F003737', 'G1017', '172184', '127'],
  'chicken-bone-roast': ['18-334', 'F002645', 'M10048', '172376', '848'],
  'chickpeas-cooked': ['13-662', 'F002882', 'X76', '173757', '3390'],
}
const sourceOrder = ['uk-cofid', 'au-afcd', 'nz-concise', 'usda-sr', 'ca-cnf']
const directory = new URL('../backups/food-research/', import.meta.url)
const databases = JSON.parse(await readFile(new URL('normalized-sources.json', directory), 'utf8'))
if (process.argv[2] === '--inspect') {
  const pattern = new RegExp(process.argv[3], 'i')
  for (const [source, records] of Object.entries(databases)) {
    console.log(`\n${source}`)
    for (const record of records.filter((entry) => pattern.test(entry.name)))
      console.log(`${record.recordId} ${record.name}`)
  }
  process.exit(0)
}
const nutrientIds = { calories: 208, protein: 203, carbs: 205, fat: 204, fiber: 291, sugar: 269 }
const evidence = {}

for (const [key, recordIds] of Object.entries(selected)) {
  const records = []
  for (const [index, recordId] of recordIds.entries()) {
    const source = sourceOrder[index]
    const record = databases[source].find((entry) => entry.recordId === recordId)
    if (!record) throw new Error(`Missing ${source} ${recordId} for ${key}`)
    if (source === 'ca-cnf') {
      const file = new URL(`canada-nutrients-${recordId}.json`, directory)
      let response
      try {
        response = JSON.parse(await readFile(file, 'utf8'))
      } catch {
        const result = await fetch(
          `https://food-nutrition.canada.ca/api/canadian-nutrient-file/nutrientamount/?id=${recordId}&lang=en&type=json`,
          { signal: AbortSignal.timeout(30000) },
        )
        if (!result.ok) throw new Error(`${key}: Canadian API HTTP ${result.status}`)
        response = await result.json()
        await writeFile(file, JSON.stringify(response))
      }
      const amounts = Array.isArray(response) ? response : response.value
      if (!Array.isArray(amounts) || amounts.some((entry) => String(entry.food_code) !== recordId))
        throw new Error(`Invalid Canadian nutrient response: ${recordId}`)
      record.nutrients = Object.fromEntries(
        Object.entries(nutrientIds).map(([nutrient, code]) => [
          nutrient,
          amounts.find((entry) => entry.nutrient_name_id === code)?.nutrient_value ?? null,
        ]),
      )
      record.nutrientProvenance = Object.fromEntries(
        Object.entries(nutrientIds).map(([nutrient, code]) => [
          nutrient,
          amounts.find((entry) => entry.nutrient_name_id === code)?.nutrient_source_id ?? null,
        ]),
      )
      record.energyUnit = 'kcal'
      record.carbohydrateDefinition = 'Total carbohydrate; CNF may incorporate USDA values'
    }
    const cachedFile =
      source === 'ca-cnf'
        ? `canada-nutrients-${recordId}.json`
        : source === 'usda-sr'
          ? 'usda-sr.zip'
          : `${source}.xlsx`
    record.accessedAt = (await stat(new URL(cachedFile, directory))).mtime.toISOString()
    records.push(record)
  }
  evidence[key] = { records }
  console.log(`\n${key}`)
  for (const record of records)
    console.log(
      `${record.source} ${record.recordId} ${record.name}: ${JSON.stringify(record.nutrients)} (${record.energyUnit})`,
    )
}
await writeFile(new URL('selected-evidence.json', directory), JSON.stringify(evidence, null, 2))

if (process.argv.includes('--publish')) {
  const numeric = (value) =>
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value))
  for (const entry of Object.values(evidence)) {
    entry.numericCoverage = Object.fromEntries(
      Object.keys(nutrientIds).map((key) => [
        key,
        entry.records.filter((record) => numeric(record.nutrients[key])).length,
      ]),
    )
    entry.status = Object.values(entry.numericCoverage).every((count) => count >= 5)
      ? 'reviewed'
      : 'incomplete'
    entry.publishedSource = entry.status === 'reviewed' ? 'usda-sr' : null
  }
  await writeFile(
    new URL('../src/data/foods/evidence.json', import.meta.url),
    JSON.stringify(evidence, null, 2) + '\n',
  )
  console.log(
    `Published ${Object.values(evidence).filter((entry) => entry.status === 'reviewed').length} reviewed profiles; incomplete profiles retain their existing values.`,
  )
}
