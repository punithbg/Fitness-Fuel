import BodyModel, { type Muscle } from 'react-body-highlighter'
import type { ReferenceExercise } from '../../../data/exercises/model'

const regions: Record<ReferenceExercise['primaryMuscle'], Muscle[]> = {
  Chest: ['chest'],
  Back: ['upper-back'],
  Shoulders: ['front-deltoids', 'back-deltoids'],
  Biceps: ['biceps'],
  Triceps: ['triceps'],
  Forearms: ['forearm'],
  Quadriceps: ['quadriceps'],
  Hamstrings: ['hamstring'],
  Glutes: ['gluteal'],
  Calves: ['calves'],
  Abdominals: ['abs'],
  Obliques: ['obliques'],
  'Lower back': ['lower-back'],
  Adductors: ['adductor'],
  'Hip flexors': [],
  'Full body': ['chest', 'upper-back', 'abs', 'gluteal', 'quadriceps', 'hamstring'],
  'Cardio and conditioning': [],
}

export function ExerciseMuscles({ exercise }: { exercise: ReferenceExercise }) {
  let primary = regions[exercise.primaryMuscle]
  if (exercise.primaryTargets.includes('Anterior deltoid')) primary = ['front-deltoids']
  if (exercise.primaryTargets.includes('Posterior deltoid')) primary = ['back-deltoids']
  if (exercise.primaryTargets.includes('Upper trapezius')) primary = ['trapezius']
  if (exercise.primaryTargets.includes('Gluteus medius')) primary = ['abductors']
  const secondary = [
    ...new Set(exercise.secondaryMuscles.flatMap((muscle) => regions[muscle])),
  ].filter((muscle) => !primary.includes(muscle))
  const data = [
    { name: 'Primary region', muscles: primary, frequency: 2 },
    { name: 'Secondary region', muscles: secondary, frequency: 1 },
  ]
  return (
    <section className="exercise-muscles" aria-label="Target muscle illustration">
      <h3>Target muscles</h3>
      <div
        className="exercise-muscle-models"
        role="img"
        aria-label={`Primary: ${exercise.primaryTargets.join(', ')}. Secondary groups: ${exercise.secondaryMuscles.join(', ') || 'none listed'}. Schematic surface regions.`}
      >
        {(['anterior', 'posterior'] as const).map((view) => (
          <figure key={view}>
            <div aria-hidden="true">
              <BodyModel
                type={view}
                data={data}
                bodyColor="var(--line)"
                highlightedColors={['var(--chart-green)', 'var(--primary)']}
                style={{ width: '100%', maxWidth: 170, margin: 'auto' }}
              />
            </div>
            <figcaption>{view === 'anterior' ? 'Front' : 'Back'}</figcaption>
          </figure>
        ))}
      </div>
      <p className="exercise-muscle-legend">
        <span>
          <i className="primary" />
          Primary region
        </span>
        <span>
          <i className="secondary" />
          Secondary region
        </span>
      </p>
      <p className="muted">{exercise.primaryTargets.join(', ')}</p>
      {!primary.length && (
        <p className="muted">Primary target not represented on this surface diagram.</p>
      )}
    </section>
  )
}
