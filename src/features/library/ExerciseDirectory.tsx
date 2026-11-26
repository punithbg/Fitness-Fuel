import {
  ArrowLeft,
  ArrowRight,
  Check,
  GitCompareArrows,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { type FitnessData } from '../../data'
import { activeRepository } from '../../data/cloud/session'
import { exerciseCatalog } from '../../data/exercises/catalog'
import { demonstrationSources } from '../../data/exercises/demonstrations'
import {
  exerciseCategories,
  filterExercises,
  type ExerciseFilters,
  type ReferenceExercise,
} from '../../data/exercises/model'
import { stamp } from '../../domain'
import { useAction } from '../../shared'
import { Empty, ErrorMessage, Modal, PageTitle } from '../../shared/ui'
import { useAccount } from '../auth/AuthContext'
import { ExerciseMuscles } from './components/ExerciseMuscles'

const filterFields: { key: keyof ExerciseFilters; label: string }[] = [
  { key: 'muscle', label: 'Muscle group' },
  { key: 'primaryMuscle', label: 'Primary group' },
  { key: 'primaryTargets', label: 'Primary muscle' },
  { key: 'secondaryMuscles', label: 'Secondary muscle' },
  { key: 'equipment', label: 'Equipment' },
  { key: 'mechanics', label: 'Compound / isolation' },
  { key: 'difficulty', label: 'Difficulty' },
  { key: 'movementPattern', label: 'Movement pattern' },
  { key: 'position', label: 'Body position' },
  { key: 'angle', label: 'Angle' },
  { key: 'grip', label: 'Grip' },
  { key: 'laterality', label: 'Unilateral / bilateral' },
]

const filterOptions = Object.fromEntries(
  filterFields.map(({ key }) => [
    key,
    [
      ...new Set(
        exerciseCatalog.flatMap((exercise) => {
          const value =
            key === 'muscle'
              ? [exercise.primaryMuscle, ...exercise.secondaryMuscles]
              : exercise[key]
          return value === null ? [] : Array.isArray(value) ? value : [value]
        }),
      ),
    ].sort(),
  ]),
) as Record<keyof ExerciseFilters, string[]>

function facts(exercise: ReferenceExercise): [string, string][] {
  return [
    ['Primary group', exercise.primaryMuscle],
    ['Primary muscle', exercise.primaryTargets.join(', ')],
    ['Secondary muscles', exercise.secondaryMuscles.join(', ') || 'None listed'],
    ['Equipment', exercise.equipment.join(', ')],
    ['Category', exerciseCategories(exercise).join(', ')],
    ['Movement pattern', exercise.movementPattern],
    ['Variation', exercise.variations.join(', ')],
    ['Body position', exercise.position],
    ['Angle', exercise.angle ?? 'Not applicable'],
    ['Grip', exercise.grip ?? 'Not specified / not applicable'],
    ['Laterality', exercise.laterality],
    ['Mechanics', exercise.mechanics],
    ['Difficulty', exercise.difficulty],
  ]
}

function Demonstration({ exercise }: { exercise: ReferenceExercise }) {
  const source = demonstrationSources[exercise.id]
  const [failed, setFailed] = useState(false)
  if (!source) return <p className="muted">Demonstration not yet available for this variation.</p>
  return (
    <section className="exercise-demonstration" aria-label="Exercise demonstration">
      {!failed ? (
        <div className="exercise-frames">
          {[0, 1].map((frame) => (
            <figure key={frame}>
              <img
                src={`/data/exercises/images/${source.sourceId}/${frame}.jpg`}
                alt={`${exercise.name}, reference position ${frame + 1}`}
                width={400}
                height={300}
                onError={() => setFailed(true)}
              />
              <figcaption>Position {frame + 1}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p role="status">Demonstration image unavailable.</p>
      )}
    </section>
  )
}

const pageSize = 24

export default function ExerciseDirectory({ data }: { data: FitnessData }) {
  const account = useAccount()
  const action = useAction()
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search)
  const [filters, setFilters] = useState<ExerciseFilters>({})
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<ReferenceExercise | null>(null)
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [comparing, setComparing] = useState(false)
  const [message, setMessage] = useState('')
  const results = filterExercises(exerciseCatalog, query, filters)
  const currentPage = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1))
  const visible = results.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  const comparisons = compareIds.map((exerciseId) =>
    exerciseCatalog.find((exercise) => exercise.id === exerciseId)!,
  )
  const savedNames = new Set(data.exercises.map((exercise) => exercise.name.toLowerCase().trim()))
  const savedIds = new Set(data.exercises.map((exercise) => exercise.id))
  const saved = (exercise: ReferenceExercise) =>
    savedIds.has(`reference:${exercise.id}`) || savedNames.has(exercise.name.toLowerCase())

  function reset() {
    setSearch('')
    setFilters({})
    setPage(0)
  }

  function add(exercise: ReferenceExercise) {
    setMessage('')
    void action.run(async () => {
      const repository = activeRepository()
      if (!account || !repository) throw new Error('Sign in to add an exercise to your library.')
      if (saved(exercise)) return
      await repository.save('exercises', {
        ...stamp(),
        id: `reference:${exercise.id}`,
        name: exercise.name,
        muscle: exercise.primaryMuscle,
        archived: false,
        notes: [
          exercise.equipment.join(', '),
          ...exercise.instructions,
          `Cues: ${exercise.cues.join(' ')}`,
          `Safety: ${exercise.safety.join(' ')}`,
        ]
          .join('\n')
          .slice(0, 2000),
      })
      setMessage(`${exercise.name} added to your library.`)
    })
  }

  return (
    <>
      <PageTitle eyebrow="Training reference" title="Exercise directory">
        <button
          className="button secondary"
          disabled={compareIds.length < 2}
          onClick={() => setComparing(true)}
        >
          <GitCompareArrows size={17} />
          Compare ({compareIds.length}/3)
        </button>
      </PageTitle>
      <div className="exercise-search-row">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Search exercise directory"
            placeholder="Search exercises"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(0)
            }}
          />
        </label>
        <button className="button secondary" onClick={reset}>
          <RotateCcw size={16} />
          Reset filters
        </button>
      </div>
      <details className="exercise-filter-panel">
        <summary>
          Filters{' '}
          {Object.values(filters).filter(Boolean).length > 0 &&
            `(${Object.values(filters).filter(Boolean).length})`}
        </summary>
        <div className="exercise-filter-grid">
          {filterFields.map(({ key, label }) => (
            <label key={key}>
              {label}
              <select
                value={filters[key] ?? ''}
                onChange={(event) => {
                  setFilters({ ...filters, [key]: event.target.value })
                  setPage(0)
                }}
              >
                <option value="">All</option>
                {filterOptions[key].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </details>
      <ErrorMessage error={action.error} />
      {message && <p role="status">{message}</p>}
      <div className="exercise-result-heading">
        <p aria-live="polite">
          {results.length} of {exerciseCatalog.length} exercises
        </p>
        {compareIds.length > 0 && (
          <button className="text-button" onClick={() => setCompareIds([])}>
            Clear comparison
          </button>
        )}
      </div>
      {results.length ? (
        <div className="exercise-results">
          {visible.map((exercise) => (
            <article className="exercise-result" key={exercise.id}>
              <div>
                <button className="exercise-name" onClick={() => setSelected(exercise)}>
                  {exercise.name}
                </button>
                <p className="muted">
                  {exercise.primaryMuscle} · {exercise.equipment.join(' + ')}
                </p>
                <p className="exercise-result-meta">
                  {exercise.movementPattern} · {exercise.position} · {exercise.difficulty}
                </p>
              </div>
              <div className="exercise-result-actions">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    aria-label={`Compare ${exercise.name}`}
                    checked={compareIds.includes(exercise.id)}
                    disabled={!compareIds.includes(exercise.id) && compareIds.length >= 3}
                    onChange={(event) =>
                      setCompareIds(
                        event.target.checked
                          ? [...compareIds, exercise.id]
                          : compareIds.filter((exerciseId) => exerciseId !== exercise.id),
                      )
                    }
                  />
                  Compare
                </label>
                <button
                  className="icon-button"
                  aria-label={`Add ${exercise.name} to library`}
                  title={
                    saved(exercise)
                      ? 'Already in library (including archived)'
                      : account
                        ? 'Add to library'
                        : 'Sign in to add to library'
                  }
                  disabled={!account || action.busy || saved(exercise)}
                  onClick={() => add(exercise)}
                >
                  {saved(exercise) ? <Check size={18} /> : <Plus size={18} />}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty title="No matching exercises">No entries match these filters.</Empty>
      )}
      {results.length > pageSize && (
        <nav className="exercise-pagination" aria-label="Exercise pages">
          <button
            className="icon-button"
            aria-label="Previous exercise page"
            title="Previous page"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            <ArrowLeft size={18} />
          </button>
          <span>
            Page {currentPage + 1} of {Math.ceil(results.length / pageSize)}
          </span>
          <button
            className="icon-button"
            aria-label="Next exercise page"
            title="Next page"
            disabled={(currentPage + 1) * pageSize >= results.length}
            onClick={() => setPage(currentPage + 1)}
          >
            <ArrowRight size={18} />
          </button>
        </nav>
      )}
      <p className="exercise-credit">
        Reference catalog v1 · General training guidance, not individualized coaching. Stop if a
        movement causes pain.
      </p>
      {selected && (
        <Modal title={selected.name} onClose={() => setSelected(null)} wide>
          <Demonstration key={selected.id} exercise={selected} />
          <ExerciseMuscles exercise={selected} />
          <dl className="exercise-facts">
            {facts(selected).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="exercise-guidance">
            <section>
              <h3>Movement instructions</h3>
              <ol>
                {selected.instructions.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </section>
            {(
              [
                ['Form cues', selected.cues],
                ['Common mistakes', selected.mistakes],
                ['Safety precautions', selected.safety],
              ] as const
            ).map(([label, items]) => (
              <section key={label}>
                <h3>{label}</h3>
                <ul>
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <button
            className="button"
            disabled={!account || action.busy || saved(selected)}
            onClick={() => add(selected)}
          >
            <Plus size={17} />
            {saved(selected) ? 'Already in library' : 'Add to library'}
          </button>
          <ErrorMessage error={action.error} />
          {message && <p role="status">{message}</p>}
        </Modal>
      )}
      {comparing && (
        <Modal title="Compare exercises" onClose={() => setComparing(false)} wide>
          <div
            className="exercise-comparison"
            role="region"
            aria-label="Exercise comparison"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Attribute</th>
                  {comparisons.map((exercise) => (
                    <th scope="col" key={exercise.id}>
                      {exercise.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {facts(comparisons[0]!).map(([label], index) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {comparisons.map((exercise) => (
                      <td key={exercise.id}>{facts(exercise)[index]![1]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </>
  )
}
