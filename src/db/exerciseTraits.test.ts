import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BODY_SHARES } from '../features/exercises/loadAnswer'
import { importBackup, parseBackup, replaceWithBackup } from '../features/settings/backup'
import { createDatabase, type EncoreDB } from './db'
import { LIBRARY_TRAITS, traitsOf } from './exerciseTraits'
import { createRecord, updateRecord } from './repository'
import { refreshExerciseTraits, SEED_EXERCISES, syncSeedExercises } from './seed'
import type { Exercise, ExerciseTraits } from './types'

const idOf = (english: string) => {
  const seed = SEED_EXERCISES.find((item) => item.names.en === english)
  if (!seed) {
    throw new Error(`${english} is not in the library`)
  }
  return seed.id
}

/** What version 1.2.0 left on the phone: the adductor machine under quads, no traits. */
const oldAdductor: Exercise = {
  id: idOf('Hip Adduction Machine'),
  names: { pt: 'Cadeira adutora', en: 'Hip Adduction Machine' },
  muscleGroup: 'quads',
  equipment: 'machine',
  isCustom: false,
  createdAt: 5,
  updatedAt: 0,
  deletedAt: null,
}

describe('library traits', () => {
  it('every library exercise has traits, and no line is left over', () => {
    expect(Object.keys(LIBRARY_TRAITS).sort()).toEqual(
      SEED_EXERCISES.map((seed) => seed.id).sort(),
    )
  })

  it('the main muscle is never also secondary, and no muscle repeats', () => {
    for (const { names, muscleGroup, traits } of SEED_EXERCISES) {
      expect(traits.secondaryMuscles, names.en).not.toContain(muscleGroup)
      expect(new Set(traits.secondaryMuscles).size, names.en).toBe(
        traits.secondaryMuscles.length,
      )
    }
  })

  it('the share of the body is one the form offers, and only where a body is lifted', () => {
    for (const { names, traits } of SEED_EXERCISES) {
      expect(Object.values(BODY_SHARES), names.en).toContain(traits.bodyweightShare)
      if (traits.loadType === 'external') {
        expect(traits.bodyweightShare, names.en).toBe(0)
      }
    }
  })

  it('the assisted machines lift the whole body, minus the help', () => {
    const assisted = SEED_EXERCISES.filter((seed) => seed.traits.loadType === 'assisted')
    expect(assisted.map((seed) => seed.names.en)).toEqual([
      'Assisted Pull-up',
      'Assisted Dips',
    ])
    for (const { traits } of assisted) {
      expect(traits).toMatchObject({ bodyweightShare: 1, doubleLoad: false })
    }
  })

  it('bodyweight equipment and bodyweight load go together', () => {
    for (const { names, equipment, traits } of SEED_EXERCISES) {
      expect(traits.loadType === 'bodyweight', names.en).toBe(equipment === 'bodyweight')
    }
  })
})

describe('traitsOf', () => {
  it('a user exercise never classified gets careful defaults', () => {
    expect(traitsOf({ muscleGroup: 'chest', equipment: 'dumbbell' })).toEqual({
      secondaryMuscles: [],
      measure: 'reps',
      loadType: 'external',
      bodyweightShare: 0,
      doubleLoad: true,
    })
    expect(traitsOf({ muscleGroup: 'core', equipment: 'bodyweight' })).toMatchObject({
      loadType: 'bodyweight',
      bodyweightShare: 0,
      doubleLoad: false,
    })
  })

  it('leaves out of the secondary muscles the one that became the main muscle', () => {
    const traits: ExerciseTraits = {
      secondaryMuscles: ['triceps', 'shoulders'],
      measure: 'reps',
      loadType: 'external',
      bodyweightShare: 0,
      doubleLoad: false,
    }
    const result = traitsOf({ muscleGroup: 'triceps', equipment: 'barbell', traits })
    expect(result.secondaryMuscles).toEqual(['shoulders'])
  })
})

describe('refreshing the exercises already on the device', () => {
  let db: EncoreDB

  beforeEach(() => {
    db = createDatabase(`encore-traits-${crypto.randomUUID()}`)
  })
  afterEach(() => db.delete())

  const custom = (pt: string, en = pt) =>
    createRecord<Exercise>(db.exercises, {
      names: { pt, en },
      muscleGroup: 'back',
      equipment: 'barbell',
      isCustom: true,
    })

  it('a library exercise follows the code, without becoming a new version', async () => {
    await db.exercises.add(oldAdductor)

    await syncSeedExercises(db)

    expect(await db.exercises.get(oldAdductor.id)).toEqual({
      ...oldAdductor,
      muscleGroup: 'adductors',
      traits: LIBRARY_TRAITS[oldAdductor.id],
    })
  })

  it('a second launch changes nothing', async () => {
    await custom('Remada cavalinho', 'T-Bar Row')
    await syncSeedExercises(db)

    expect(await refreshExerciseTraits(db)).toBe(0)
  })

  it('a user exercise with the name of a library one inherits from it, and will sync', async () => {
    const mine = await custom('cadeira ADUTORA')

    await syncSeedExercises(db)

    const saved = await db.exercises.get(mine.id)
    expect(saved).toMatchObject({
      names: { pt: 'cadeira ADUTORA' },
      isCustom: true,
      muscleGroup: 'adductors',
      traits: LIBRARY_TRAITS[oldAdductor.id],
      unsynced: 1,
    })
    expect(saved?.updatedAt).toBeGreaterThan(mine.updatedAt)
  })

  it('leaves alone a user exercise with another name, or already classified', async () => {
    const other = await custom('Remada do João')
    const classified = await custom('Remada cavalinho')
    const traits: ExerciseTraits = {
      secondaryMuscles: ['forearms'],
      measure: 'reps',
      loadType: 'external',
      bodyweightShare: 0,
      doubleLoad: true,
    }
    await updateRecord(db.exercises, classified.id, { traits })

    await syncSeedExercises(db)

    expect(await db.exercises.get(other.id)).toEqual(other)
    expect((await db.exercises.get(classified.id))?.traits).toEqual(traits)
  })

  describe('backup', () => {
    const file = (exercises: unknown[]) =>
      parseBackup(
        JSON.stringify({
          format: 'encore-backup',
          schemaVersion: 6,
          exportedAt: 1,
          tables: {
            exercises,
            splits: [],
            routines: [],
            routineExercises: [],
            workouts: [],
            setEntries: [],
            settings: [],
            bodyWeights: [],
          },
        }),
      )

    it('an old file gets the traits as it comes in, merging or replacing', async () => {
      await importBackup(db, file([oldAdductor]))
      expect(await db.exercises.get(oldAdductor.id)).toMatchObject({
        muscleGroup: 'adductors',
        traits: LIBRARY_TRAITS[oldAdductor.id],
      })

      await replaceWithBackup(db, file([oldAdductor]))
      expect(await db.exercises.toArray()).toEqual([
        {
          ...oldAdductor,
          muscleGroup: 'adductors',
          traits: LIBRARY_TRAITS[oldAdductor.id],
        },
      ])
    })

    it('traits survive the file; a broken one rejects it', () => {
      const traits = LIBRARY_TRAITS[idOf('Pull-up')]
      const row = { ...oldAdductor, traits }
      expect(file([row]).tables.exercises[0]).toEqual(row)

      const broken: unknown[] = [
        null,
        { ...traits, secondaryMuscles: ['wings'] },
        { ...traits, measure: 'miles' },
        { ...traits, loadType: undefined },
        { ...traits, bodyweightShare: 2 },
        { ...traits, doubleLoad: 'yes' },
      ]
      for (const value of broken) {
        expect(() => file([{ ...oldAdductor, traits: value }])).toThrow('invalid')
      }
    })

    it('a repeated secondary muscle is kept once', () => {
      const traits = {
        ...LIBRARY_TRAITS[idOf('Pull-up')],
        secondaryMuscles: ['biceps', 'biceps'],
      }
      expect(file([{ ...oldAdductor, traits }]).tables.exercises[0]).toMatchObject({
        traits: { secondaryMuscles: ['biceps'] },
      })
    })
  })
})
