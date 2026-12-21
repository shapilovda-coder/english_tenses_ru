import { isCorrectAnswer } from "@/lib/answers";
import { shuffle } from "@/lib/trainer";
import type { ExerciseQuestion } from "@/lib/types";

export type Exercise =
  | { type: "choice"; options: string[] }
  | { type: "spot"; options: string[]; errorIndex: number }
  | { type: "tiles"; options: string[] };

export function prepareExercise(q: ExerciseQuestion): Exercise {
  if (q.words?.length) {
    const options = shuffle(q.words);
    if (isCorrectAnswer(q, options.join(" "))) options.push(options.shift()!);
    return { type: "tiles", options };
  }
  if (q.fragments && q.errorIndex !== undefined) {
    return { type: "spot", options: q.fragments, errorIndex: q.errorIndex };
  }
  if (q.choices?.length) return { type: "choice", options: shuffle(q.choices) };
  throw new Error(`Missing response options for ${q.id}`);
}

export function solution(q: ExerciseQuestion) {
  return q.prompt.includes("___") ? q.prompt.replace("___", q.answer) : q.answer;
}
