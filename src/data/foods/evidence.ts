import { nutrientKeys, nutrientsSchema, type Nutrients } from '../../domain'
import reviewedEvidence from './evidence.json'

type FoodEvidence = {
  records: {
    source: string
    recordId: string
    name: string
    nutrients: Record<keyof Nutrients, number | string | null>
    energyUnit: string
    carbohydrateDefinition: string
    url: string
    accessedAt: string
  }[]
  numericCoverage: Record<keyof Nutrients, number>
  status: string
  publishedSource: string | null
}

export const foodEvidence: Record<string, FoodEvidence> = reviewedEvidence

export const nutritionSources: Record<
  string,
  { name: string; attribution: string; license: string }
> = {
  'uk-cofid': {
    name: 'UK CoFID 2021',
    attribution:
      'Public Health England. Contains public sector information licensed under the Open Government Licence v3.0.',
    license: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
  },
  'au-afcd': {
    name: 'Australian Food Composition Database, release 3',
    attribution: 'Food Standards Australia New Zealand. CC BY 4.0.',
    license: 'https://www.foodstandards.gov.au/legal-policies/copyright',
  },
  'nz-concise': {
    name: 'New Zealand Concise Tables, 14th edition',
    attribution:
      'The New Zealand Institute for Bioeconomy Science Limited and the Ministry of Health (New Zealand), on behalf of the Crown. These original FOODfiles values and their use are subject to the linked terms of use.',
    license: 'https://www.foodcomposition.co.nz/terms',
  },
  'usda-sr': {
    name: 'USDA FoodData Central, SR Legacy',
    attribution:
      'US Department of Agriculture, Agricultural Research Service. Public-domain nutrient data.',
    license: 'https://fdc.nal.usda.gov/data-documentation.html',
  },
  'ca-cnf': {
    name: 'Canadian Nutrient File',
    attribution:
      'Health Canada. May incorporate USDA measurements; not an independent fifth laboratory analysis.',
    license:
      'https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/nutrient-data/canadian-nutrient-file.html',
  },
}

export function publishedFoodProfile(key: string) {
  const evidence = foodEvidence[key]
  if (
    !evidence ||
    evidence.status !== 'reviewed' ||
    new Set(evidence.records.map((record) => record.source)).size < 5 ||
    nutrientKeys.some((nutrient) => evidence.numericCoverage[nutrient] < 5)
  )
    return undefined
  const record = evidence.records.find((record) => record.source === evidence.publishedSource)
  if (!record) return undefined
  return {
    nutrients: nutrientsSchema.parse(record.nutrients),
    source: `USDA FoodData Central SR Legacy, FDC ${record.recordId}: ${record.url}. Cross-checked with UK CoFID 2021, Australian AFCD release 3, NZ Concise Tables 14 and Canadian Nutrient File. Five dataset references, not five independent measurements.`,
  }
}
