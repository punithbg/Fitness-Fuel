import { foodEvidence, nutritionSources } from '../../../data/foods/evidence'
import { nutrientKeys, nutrientLabels } from '../../../domain'

export function FoodEvidence({ foodId }: { foodId: string }) {
  const evidence = foodEvidence[foodId.replace(/^starter-food-v1-/, '')]
  if (!evidence)
    return <p>Five-source review pending. Existing reference values have not been changed.</p>
  const incomplete = nutrientKeys.filter((key) => evidence.numericCoverage[key] < 5)
  return (
    <section className="food-evidence" aria-label="Nutrition evidence">
      <p>
        <strong>
          {evidence.status === 'reviewed'
            ? 'Five-source cross-check recorded'
            : 'Incomplete five-source nutrient coverage'}
        </strong>
      </p>
      {incomplete.length > 0 && (
        <p>
          Numeric references:{' '}
          {incomplete
            .map((key) => `${nutrientLabels[key]} ${evidence.numericCoverage[key]}/5`)
            .join(', ')}
          . Existing values retained.
        </p>
      )}
      <p>
        Each record is per 100 g edible portion. Varieties, maturity and analysis methods differ.
        Available and total carbohydrate are not equivalent. Source values are not averaged; a
        cross-check is not a guarantee of exact composition.
      </p>
      <ul>
        {evidence.records.map((record) => {
          const source = nutritionSources[record.source]
          return (
            <li key={record.source}>
              <a href={record.url} target="_blank" rel="noreferrer">
                {source.name} · {record.recordId}
              </a>
              {evidence.publishedSource === record.source && <strong> · Displayed profile</strong>}
              <p>{record.name}</p>
              <p>Source retrieved {record.accessedAt.slice(0, 10)} · Per 100 g</p>
              <p className="food-source-values">
                {nutrientKeys
                  .map(
                    (key) =>
                      `${nutrientLabels[key]}: ${record.nutrients[key] ?? 'Not reported'} ${key === 'calories' ? record.energyUnit : 'g'}`,
                  )
                  .join(' | ')}
              </p>
              <p>{record.carbohydrateDefinition}</p>
              <p>
                {source.attribution}{' '}
                <a href={source.license} target="_blank" rel="noreferrer">
                  Terms
                </a>
              </p>
            </li>
          )
        })}
      </ul>
      {incomplete.length > 0 && (
        <p>
          N and blank values mean not reported. Tr means trace, not a numeric zero. Neither is
          counted as a numeric confirmation.
        </p>
      )}
    </section>
  )
}
