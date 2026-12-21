import { comparisonPractice } from "@/content/practice";
import { tenseMap } from "@/content/tenses";
import { toBeWarmupQuestions } from "@/content/tobe-warmup";
import type { Topic } from "@/content/topics";

type Example = { prompt: string; answer: string; clue: string; choices?: string[] };

function practiceFor(topic: Topic): Example[] {
  if (topic.mode === "tobe_warmup") return toBeWarmupQuestions;
  if (topic.practiceId) return comparisonPractice[topic.practiceId];
  return topic.tenseIds.flatMap((id) => tenseMap[id].exerciseTemplates);
}

// These examples are part of the HTML. No JavaScript or saved session is required.
export function LessonExamples({ topic }: { topic: Topic }) {
  const options = practiceFor(topic).filter((row) => row.prompt.includes("___") && row.choices?.length);
  if (options.length < 3) return null;
  const samples = [options[0], options[Math.floor(options.length / 2)], options[options.length - 1]];
  return (
    <section className="section" aria-labelledby="sample-title">
      <div className="topic-section glass">
        <h2 id="sample-title">Три задания для самопроверки</h2>
        <p>Подставь подходящий вариант и открой объяснение. Эти задания не влияют на результат тренировки.</p>
        <ol className="sample-list">
          {samples.map((sample) => (
            <li key={sample.prompt}>
              <strong lang="en">{sample.prompt}</strong>
              <p lang="en">{sample.choices?.slice().sort().join(" / ")}</p>
              <details>
                <summary>Проверить себя</summary>
                <p lang="en">{sample.prompt.replace("___", sample.answer)}</p>
                <p>{sample.clue}</p>
              </details>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
