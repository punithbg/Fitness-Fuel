import { describe, expect, it } from 'vitest'
import { exerciseCatalog } from './catalog'
import { demonstrationSources } from './demonstrations'
import {
  equipmentTypes,
  exerciseCategories,
  filterExercises,
  muscleGroups,
  referenceExerciseSchema,
  type ReferenceExercise,
} from './model'

const bench: ReferenceExercise = {
  id: 'barbell-flat-bench-press',
  name: 'Barbell Flat Bench Press',
  primaryMuscle: 'Chest',
  primaryTargets: ['Pectoralis major'],
  secondaryMuscles: ['Shoulders', 'Triceps'],
  equipment: ['Barbell'],
  setup: 'Flat bench, rack and safety arms.',
  movementPattern: 'Horizontal pressing',
  force: 'Push',
  mechanics: 'Compound',
  difficulty: 'Beginner',
  variations: ['Flat'],
  position: 'Lying',
  angle: 'Flat',
  grip: 'Overhand Grip',
  laterality: 'Bilateral',
  instructions: [
    'Lower the bar to the chest under control.',
    'Press upward to the starting position.',
  ],
  cues: ['Keep feet planted.'],
  mistakes: ['Bouncing the bar.'],
  safety: ['Use safety arms or a spotter.'],
}

describe('exercise reference model', () => {
  it('attaches every demonstration to an existing catalog entry', () => {
    const identifiers = new Set(exerciseCatalog.map((exercise) => exercise.id))
    for (const key of Object.keys(demonstrationSources))
      expect(identifiers.has(key), key).toBe(true)
    expect(demonstrationSources['high-cable-curl']).toBeUndefined()
    expect(demonstrationSources['dumbbell-split-squat']).toBeUndefined()
    expect(demonstrationSources['dumbbell-bulgarian-split-squat']?.sourceId).toBe(
      'Split_Squat_with_Dumbbells',
    )
  })
  it('covers every requested muscle group, equipment class and difficulty', () => {
    for (const muscle of muscleGroups)
      expect(
        exerciseCatalog.some((exercise) => exercise.primaryMuscle === muscle),
        muscle,
      ).toBe(true)
    for (const equipment of equipmentTypes)
      expect(
        exerciseCatalog.some((exercise) => exercise.equipment.includes(equipment)),
        equipment,
      ).toBe(true)
    for (const difficulty of ['Beginner', 'Intermediate', 'Advanced'])
      expect(exerciseCatalog.some((exercise) => exercise.difficulty === difficulty)).toBe(true)
    expect(
      filterExercises(exerciseCatalog, 'calf', {
        primaryTargets: 'Soleus',
        position: 'Seated',
      }).map((exercise) => exercise.name),
    ).toEqual(
      expect.arrayContaining(['Seated Dumbbell Calf Raise', 'Seated Plate-Loaded Calf Raise']),
    )
    expect(
      exerciseCatalog.find((exercise) => exercise.name === 'Seated Plate-Loaded Calf Raise')
        ?.primaryTargets,
    ).toEqual(['Soleus'])
  })
  it('keeps unique, complete reference entries and distinct chest variations', () => {
    expect(new Set(exerciseCatalog.map((exercise) => exercise.id)).size).toBe(
      exerciseCatalog.length,
    )
    for (const exercise of exerciseCatalog) {
      expect(referenceExerciseSchema.safeParse(exercise).success, exercise.name).toBe(true)
      expect(exercise.secondaryMuscles, exercise.name).not.toContain(exercise.primaryMuscle)
    }
    for (const equipment of ['Barbell', 'Dumbbell', 'Smith Machine']) {
      for (const angle of ['Flat', 'Incline', 'Decline']) {
        expect(
          exerciseCatalog.some((exercise) => exercise.name === `${equipment} ${angle} Bench Press`),
        ).toBe(true)
      }
    }
    expect(
      filterExercises(exerciseCatalog, 'machine chest press', { equipment: 'Selectorized Machine' })
        .length,
    ).toBe(3)
    expect(
      filterExercises(exerciseCatalog, 'machine chest press', { equipment: 'Plate-Loaded Machine' })
        .length,
    ).toBe(3)
  })
  it('requires the complete guidance and classification contract', () => {
    expect(referenceExerciseSchema.safeParse(bench).success).toBe(true)
    expect(referenceExerciseSchema.safeParse({ ...bench, safety: [] }).success).toBe(false)
    expect(referenceExerciseSchema.safeParse({ ...bench, equipment: ['Machine'] }).success).toBe(
      false,
    )
  })
  it('combines name tokens with primary, secondary, equipment and angle filters', () => {
    const incline = {
      ...bench,
      id: 'incline',
      name: 'Dumbbell Incline Bench Press',
      equipment: ['Dumbbell'],
      angle: 'Incline',
    } as ReferenceExercise
    expect(
      filterExercises([bench, incline], 'bench barbell', { muscle: 'Triceps', angle: 'Flat' }),
    ).toEqual([bench])
    expect(
      filterExercises([bench, incline], '', {
        equipment: 'Dumbbell',
        primaryMuscle: 'Chest',
        secondaryMuscles: 'Triceps',
      }),
    ).toEqual([incline])
    expect(filterExercises([bench], '', { grip: 'Neutral Grip' })).toEqual([])
  })
  it('does not invent angles, grips or isolation labels for conditioning', () => {
    const cardio: ReferenceExercise = {
      ...bench,
      movementPattern: 'Cardio and conditioning',
      mechanics: 'Not applicable',
      force: 'Mixed',
      angle: null,
      grip: null,
    }
    expect(exerciseCategories(cardio)).toEqual(['Cardio and conditioning'])
    expect(filterExercises([cardio], '', { angle: 'Flat' })).toEqual([])
    expect(exerciseCategories(bench)).toContain('Horizontal pressing')
  })
})
