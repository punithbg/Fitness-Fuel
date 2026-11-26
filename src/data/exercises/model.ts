import { z } from 'zod'

export const muscleGroups = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Abdominals',
  'Obliques',
  'Lower back',
  'Adductors',
  'Hip flexors',
  'Full body',
  'Cardio and conditioning',
] as const
export const equipmentTypes = [
  'Barbell',
  'Dumbbell',
  'Smith Machine',
  'Selectorized Machine',
  'Plate-Loaded Machine',
  'Cable Machine',
  'EZ Bar',
  'Resistance Bands',
  'Kettlebell',
  'Bodyweight',
  'Suspension Trainer',
  'Landmine',
  'Medicine Ball',
  'Specialty Bars',
  'Cardio Equipment',
] as const
export const movementPatterns = [
  'Horizontal pressing',
  'Vertical pressing',
  'Horizontal pulling',
  'Vertical pulling',
  'Squat',
  'Hinge',
  'Lunge',
  'Hip flexion',
  'Hip extension',
  'Hip abduction',
  'Hip adduction',
  'Knee extension',
  'Knee flexion',
  'Ankle plantar flexion',
  'Elbow flexion',
  'Elbow extension',
  'Shoulder adduction',
  'Shoulder abduction',
  'Shoulder flexion',
  'Shoulder external rotation',
  'Scapular elevation',
  'Wrist flexion',
  'Wrist extension',
  'Grip',
  'Spinal flexion',
  'Spinal extension',
  'Core stabilization',
  'Rotation',
  'Anti-rotation',
  'Loaded carry',
  'Olympic lift',
  'Cardio and conditioning',
] as const

const text = z.string().min(1)
export const referenceExerciseSchema = z.object({
  id: text,
  name: text,
  primaryMuscle: z.enum(muscleGroups),
  primaryTargets: z.array(text).min(1),
  secondaryMuscles: z.array(z.enum(muscleGroups)),
  equipment: z.array(z.enum(equipmentTypes)).min(1),
  setup: text,
  movementPattern: z.enum(movementPatterns),
  force: z.enum(['Push', 'Pull', 'Static', 'Mixed']),
  mechanics: z.enum(['Compound', 'Isolation', 'Not applicable']),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  variations: z.array(text).min(1),
  position: text,
  angle: z.enum(['Flat', 'Incline', 'Decline']).nullable(),
  grip: text.nullable(),
  laterality: z.enum(['Bilateral', 'Unilateral', 'Alternating']),
  instructions: z.array(text).min(2),
  cues: z.array(text).min(1),
  mistakes: z.array(text).min(1),
  safety: z.array(text).min(1),
  demonstration: z.object({ sourceId: text, sourceName: text }).optional(),
})
export type ReferenceExercise = z.infer<typeof referenceExerciseSchema>
export type ExerciseFilters = Partial<
  Record<
    | 'muscle'
    | 'primaryMuscle'
    | 'primaryTargets'
    | 'secondaryMuscles'
    | 'equipment'
    | 'mechanics'
    | 'difficulty'
    | 'movementPattern'
    | 'position'
    | 'angle'
    | 'grip'
    | 'laterality',
    string
  >
>

export function exerciseCategories(exercise: ReferenceExercise): string[] {
  return [
    ...(exercise.mechanics === 'Not applicable' ? [] : [`${exercise.mechanics} exercises`]),
    ...(['Push', 'Pull'].includes(exercise.force) ? [`${exercise.force} movements`] : []),
    ...(['Squat', 'Hinge'].includes(exercise.movementPattern)
      ? [`${exercise.movementPattern} patterns`]
      : [exercise.movementPattern]),
    ...(['Rotation', 'Anti-rotation'].includes(exercise.movementPattern)
      ? ['Rotation and anti-rotation']
      : []),
  ]
}

export function filterExercises(
  exercises: ReferenceExercise[],
  query: string,
  filters: ExerciseFilters,
) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return exercises.filter((exercise) => {
    const searchable = [exercise.name, ...exercise.variations].join(' ').toLowerCase()
    return (
      words.every((word) => searchable.includes(word)) &&
      Object.entries(filters).every(([key, value]) => {
        if (!value) return true
        if (key === 'muscle')
          return (
            exercise.primaryMuscle === value ||
            exercise.secondaryMuscles.includes(value as ReferenceExercise['primaryMuscle'])
          )
        const actual = exercise[key as Exclude<keyof ExerciseFilters, 'muscle'>]
        return Array.isArray(actual) ? actual.includes(value as never) : actual === value
      })
    )
  })
}
