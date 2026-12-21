import type { TenseFamily, TimePeriod, TenseFormulas } from "@/lib/types";

export const periods = [
  { id: "past", en: "Past", ru: "Прошедшее" },
  { id: "present", en: "Present", ru: "Настоящее" },
  { id: "future", en: "Future", ru: "Будущее" },
] as const;

export const families = [
  { id: "simple", en: "Simple", ru: "Факт или привычка" },
  { id: "continuous", en: "Continuous", ru: "Действие в процессе" },
  { id: "perfect", en: "Perfect", ru: "Результат или опыт" },
  { id: "perfect_continuous", en: "Perfect Continuous", ru: "Длительность к моменту" },
] as const;

export const forms = [
  {id: "affirmative", label: "Утверждение", icon: "plus"},
  {id: "negative", label: "Отрицание", icon: "minus"},
  {id: "question", label: "Вопрос", icon: "question"},
] as const;

export type Form = keyof TenseFormulas;

// Keep the subject and verb constant so the learner can compare forms directly.
const work: Record<`${TimePeriod}_${TenseFamily}`, [string, string, string]> = {
  past_simple: ["worked", "did not work", "Did she work"],
  present_simple: ["works", "does not work", "Does she work"],
  future_simple: ["will work", "will not work", "Will she work"],
  past_continuous: ["was working", "was not working", "Was she working"],
  present_continuous: ["is working", "is not working", "Is she working"],
  future_continuous: ["will be working", "will not be working", "Will she be working"],
  past_perfect: ["had worked", "had not worked", "Had she worked"],
  present_perfect: ["has worked", "has not worked", "Has she worked"],
  future_perfect: ["will have worked", "will not have worked", "Will she have worked"],
  past_perfect_continuous: ["had been working", "had not been working", "Had she been working"],
  present_perfect_continuous: ["has been working", "has not been working", "Has she been working"],
  future_perfect_continuous: ["will have been working", "will not have been working", "Will she have been working"],
};

export function comparison(id: keyof typeof work, form: Form) {
  const [yes,no,ask] = work[id];
  if (form === "question") return ask + "?";
  return "She " + (form === "affirmative" ? yes : no) + ".";
}

export function formula(id: string, formulas: TenseFormulas, form: Form) {
  if (id === "present_simple" && form === "affirmative") return "V1 или V1 + s/es";
  if (id === "past_simple" && form === "affirmative") return "V2 или V1 + ed";
  if (id === "present_continuous" && form === "negative") return "am / is / are + not + V-ing";
  if (id === "future_simple" && form === "negative") return "will not + V1";
  if (id === "present_perfect_continuous" && form === "negative") return "have / has + not been + V-ing";
  return formulas[form].replace("subject", "S");
}
