import { traitsOf } from '../../db/exerciseTraits'
import type { Equipment, ExerciseTraits } from '../../db/types'
import type { NewExerciseInput } from './exerciseActions'

/*
 * "The load you log is...": one question a person can answer, for three technical fields
 * (`loadType`, `doubleLoad` and `bodyweightShare`).
 */

export const LOAD_ANSWERS = ['total', 'side', 'body', 'help'] as const
export type LoadAnswer = (typeof LOAD_ANSWERS)[number]

/** Shares of the body offered (a push-up lifts about two thirds of it). */
export const BODY_SHARES = { none: 0, half: 0.5, most: 0.65, all: 1 } as const
export type BodyShare = keyof typeof BODY_SHARES

export function loadAnswerOf(
  traits: Pick<ExerciseTraits, 'loadType' | 'doubleLoad'>,
): LoadAnswer {
  if (traits.loadType === 'external') {
    return traits.doubleLoad ? 'side' : 'total'
  }
  return traits.loadType === 'assisted' ? 'help' : 'body'
}

/** What the equipment suggests before anyone answers: dumbbells one side, bodyweight body. */
export function defaultLoadAnswer(equipment: Equipment): LoadAnswer {
  return loadAnswerOf(traitsOf({ muscleGroup: 'chest', equipment }))
}

/** The answers as the fields to save. The share only means something when a body is lifted. */
export function loadFromAnswer(
  answer: LoadAnswer,
  bodyweightShare: number,
): NonNullable<NewExerciseInput['load']> {
  return {
    type: answer === 'body' ? 'bodyweight' : answer === 'help' ? 'assisted' : 'external',
    double: answer === 'side',
    bodyweightShare: liftsBody(answer) ? bodyweightShare : 0,
  }
}

export function liftsBody(answer: LoadAnswer): boolean {
  return answer === 'body' || answer === 'help'
}
