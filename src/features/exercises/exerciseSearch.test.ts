import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../../db/seed'
import type { Exercise, MuscleGroup } from '../../db/types'
import { isKnownAs, matchExercise, searchWords } from './exerciseSearch'
import { NICKNAMES } from './nicknames'

const library: Exercise[] = SEED_EXERCISES.map((seed) => ({
  ...seed,
  isCustom: false,
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
}))

const search = (query: string, exercises = library) =>
  exercises.filter((exercise) => matchExercise(exercise, searchWords(query)) !== null)
const names = (query: string) => search(query).map((exercise) => exercise.names.en)
const groups = (query: string) => [
  ...new Set(search(query).map((exercise) => exercise.muscleGroup)),
]
const nicknameShown = (english: string, query: string) => {
  const exercise = library.find((item) => item.names.en === english)
  return exercise && matchExercise(exercise, searchWords(query))?.nickname
}

const custom = (name: string, muscleGroup: MuscleGroup = 'back'): Exercise => ({
  id: 'mine',
  names: { pt: name, en: name },
  muscleGroup,
  equipment: 'machine',
  isCustom: true,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
})

describe('searching by name', () => {
  it('nothing typed shows everything', () => {
    expect(search('')).toHaveLength(library.length)
    expect(search('  - ')).toHaveLength(library.length)
  })

  it('the words can come in any order, incomplete, without accents, in either language', () => {
    expect(names('halteres supino incl')).toEqual(['Incline Dumbbell Bench Press'])
    expect(names('TRICEPS frances corda')).toEqual(['French Triceps (rope)'])
    expect(names('bulgarian')).toEqual(['Bulgarian Split Squat'])
  })

  it('filler words and the plural do not get in the way', () => {
    expect(names('rosca de punho com barra')).toContain('Barbell Wrist Curl')
    expect(names('pullover com halteres')).toEqual(['Dumbbell Pullover'])
  })

  it('"pull up", "pull-up" and "pullup" are the same', () => {
    expect(names('pullup')).toContain('Pull-up')
    expect(names('pull up')).toEqual(names('pull-up'))
    expect(names('pull up')).toEqual(names('pullup'))
  })

  it('a word that does not exist finds nothing', () => {
    expect(names('supino xyz')).toEqual([])
  })
})

describe('searching by muscle', () => {
  it('finds the exercises of the muscle, by its name on screen or another one', () => {
    const quads = library.filter((exercise) => exercise.muscleGroup === 'quads')
    for (const query of ['quadríceps', 'quads']) {
      expect(search(query), query).toEqual(quads)
    }
    for (const [query, group] of [
      ['dorsal', 'back'],
      ['peitoral', 'chest'],
      ['abs', 'core'],
      ['punho', 'forearms'],
    ] as const) {
      expect(groups(query), query).toContain(group)
      expect(
        library.filter((exercise) => exercise.muscleGroup === group),
        query,
      ).toEqual(search(query).filter((exercise) => exercise.muscleGroup === group))
    }
  })

  it('"pernas" brings every leg muscle', () => {
    expect(groups('pernas')).toEqual(
      expect.arrayContaining(['quads', 'hamstrings', 'adductors', 'glutes', 'calves']),
    )
  })

  it('"costas" brings the back only', () => {
    expect(groups('costas')).toEqual(['back'])
  })

  it('adds up with the name', () => {
    expect(names('peito smith')).toEqual([
      'Smith Machine Bench Press',
      'Incline Smith Machine Press',
    ])
  })

  it('"leg press" finds leg presses, not every leg exercise', () => {
    const results = names('leg press')
    expect(results).toContain('Leg Press 45°')
    expect(results).not.toContain('Squats')
    expect(results).not.toContain('Leg Extensions')
  })
})

describe('searching by nickname', () => {
  it('finds "voador" and "graviton"', () => {
    expect(names('voador')).toEqual(['Fly Machine', 'Reverse Fly Machine'])
    expect(names('graviton')).toEqual(['Assisted Pull-up', 'Assisted Dips'])
  })

  it('says which nickname matched only when the name does not explain it', () => {
    expect(nicknameShown('Fly Machine', 'voador')).toBe('voador')
    expect(nicknameShown('Reverse Fly Machine', 'voador inverso')).toBe('voador inverso')
    expect(nicknameShown('Fly Machine', 'peck deck')).toBeNull()
    expect(nicknameShown('Fly Machine', 'peito')).toBeNull()
  })

  it('a user exercise with the name of a library one has its nicknames', () => {
    const mine = custom('cadeira ABDUTORA', 'glutes')
    expect(search('abrir as pernas', [mine])).toEqual([mine])
    expect(search('abrir as pernas', [custom('Outra')])).toEqual([])
  })

  it('a known name or nickname has nothing to create; part of one does', () => {
    const known = (name: string) => library.some((exercise) => isKnownAs(exercise, name))
    expect(known('Voador')).toBe(true)
    expect(known('SUPINO reto com barra')).toBe(true)
    expect(known('bench press')).toBe(true)
    expect(known('voador do joão')).toBe(false)
    expect(known('supino')).toBe(false)
  })
})

describe('the nickname table', () => {
  it('every line is a library exercise, and no nickname is empty or repeated in it', () => {
    const ids = new Set(library.map((exercise) => exercise.id))
    for (const [id, nicknames] of Object.entries(NICKNAMES)) {
      expect(ids).toContain(id)
      expect(nicknames.length).toBeGreaterThan(0)
      expect(new Set(nicknames).size).toBe(nicknames.length)
    }
  })

  it('every nickname finds its exercise', () => {
    for (const [id, nicknames] of Object.entries(NICKNAMES)) {
      for (const nickname of nicknames) {
        expect(
          search(nickname).map((exercise) => exercise.id),
          nickname,
        ).toContain(id)
      }
    }
  })

  it('no nickname is the full name of another exercise', () => {
    for (const [id, nicknames] of Object.entries(NICKNAMES)) {
      for (const nickname of nicknames) {
        const others = library.filter((exercise) => exercise.id !== id)
        const twin = others.find((exercise) =>
          [exercise.names.pt, exercise.names.en].some(
            (name) => name.toLowerCase() === nickname.toLowerCase(),
          ),
        )
        expect(twin?.names.en, nickname).toBeUndefined()
      }
    }
  })
})
