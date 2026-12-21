"use client";

import { startTransition, useEffect, useMemo, useState, useDeferredValue, useRef, useSyncExternalStore } from "react";

import { tenseFamilies, tenseMap, tensePeriods, tenses } from "@/content/tenses";
import { applySessionResult, buildQuestionSet, defaultProgress, getOverviewStats, getRecommendedTenses, getAccuracy, hasMistakes, trainingTopic, shuffle } from "@/lib/trainer";
import { isCorrectAnswer } from "@/lib/answers";
import { AnalyticsChoice } from "@/components/analytics";
import { track } from "@/lib/analytics";
import { readProgress, saveProgress } from "@/lib/storage";
import type { ExerciseQuestion, StoredProgress, TrainerSelection, TimePeriod, TenseFamily } from "@/lib/types";

import styles from "./trainer-app.module.css";

type AnswerState = {
  questionId: string;
  value: string;
  correct: boolean;
};

const modeOptions: Array<{
  id: TrainerSelection["mode"];
  label: string;
  description: string;
}> = [
  { id: "quick", label: "Быстрый старт", description: "До 6 вопросов с разбором ответов." },
  { id: "standard", label: "Обычная тренировка", description: "До 12 разных вопросов по выбранным темам." },
  { id: "mixed", label: "Смешанная тренировка", description: "Несколько времен в одной сессии." },
  { id: "tobe_warmup", label: "Разминка To be", description: "12 вопросов на am/is/are/was/were." },
];

function answerToLabel(question: ExerciseQuestion) {
  switch (question.kind) {
    case "multiple_choice":
      return "Выбери правильный вариант";
    case "word_order":
      return "Собери предложение";
    case "fill_blank":
      return "Заполни пропуск";
    case "tense_choice":
      return "Выбери правильное время";
    case "error_correction":
      return "Исправь ошибку";
    case "transform":
      return "Преобразуй предложение";
    default:
      return "Ответь на вопрос";
  }
}

function getFormExample(
  examples: { en: string; ru: string }[],
  type: "affirmative" | "negative" | "question"
) {
  const indexMap = {
    affirmative: 0,
    negative: 1,
    question: 2,
  } as const;

  return examples[indexMap[type]] ?? examples[0];
}

function StatPill({ label, value }: { label: string; value: string | number }) {
  return (
    <div className={styles.statPill}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ThemeToggle({
  theme,
  onToggle,
}: {
  theme: StoredProgress["theme"];
  onToggle: () => void;
}) {
  return (
    <button className={`${styles.iconButton} ${styles.themeButton}`} onClick={onToggle} type="button">
      {theme === "dark" ? "☀️ Свет" : "🌙 Тема"}
    </button>
  );
}

const subscribeHydration = () => () => {};
const defaultTenseIds = ["present_simple", "past_simple"];

interface TrainerProps {
  children?: React.ReactNode;
  initialTenseIds?: string[];
  initialMode?: TrainerSelection["mode"];
  practiceId?: string;
  compact?: boolean;
}

export function TrainerApp({ children, initialTenseIds = defaultTenseIds, initialMode = "quick", practiceId, compact = false }: TrainerProps) {
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [storedProgress, setProgress] = useState<StoredProgress>(() => readProgress());
  const progress = hydrated ? storedProgress : defaultProgress;
  const [selection, setSelection] = useState<TrainerSelection>({
    selectedTenseIds: initialTenseIds,
    mode: initialMode,
    includeWarmup: !compact,
    practiceId,
  });
  const [familyFilter, setFamilyFilter] = useState<"all" | TenseFamily>("all");
  const [periodFilter, setPeriodFilter] = useState<"all" | TimePeriod>("all");
  const [activeQuestions, setActiveQuestions] = useState<ExerciseQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
  const [wordBank, setWordBank] = useState<Record<string, string[]>>({});
  const [sessionFinished, setSessionFinished] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [hints, setHints] = useState<Record<string, boolean>>({});
  const stageRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  const [session, setSession] = useState<TrainerSelection>(selection);
  const onlyBe = initialMode === "tobe_warmup";
  const canReview = hasMistakes(progress);
  const noTopics = !onlyBe && !selection.selectedTenseIds.length;
  const isFull = selection.selectedTenseIds.length >= 4;
  const isPlaying = activeQuestions.length > 0 && !sessionFinished;
  const showStats = !compact && progress.totalQuestions > 0;
  const Heading = compact ? "h2" : "h1";

  const deferredFamilyFilter = useDeferredValue(familyFilter);
  const deferredPeriodFilter = useDeferredValue(periodFilter);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.dataset.theme = progress.theme;
  }, [progress, hydrated]);

  useEffect(() => {
    if (!activeQuestions.length) return;
    stageRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
    stageRef.current?.focus({ preventScroll: true });
  }, [activeQuestions, currentIndex, sessionFinished]);

  const filteredTenses = useMemo(() => {
    return tenses.filter((tense) => {
      const familyMatches = deferredFamilyFilter === "all" || tense.family === deferredFamilyFilter;
      const periodMatches = deferredPeriodFilter === "all" || tense.period === deferredPeriodFilter;
      return familyMatches && periodMatches;
    });
  }, [deferredFamilyFilter, deferredPeriodFilter]);

  const overviewStats = useMemo(() => getOverviewStats(progress), [progress]);
  const recommended = useMemo(() => getRecommendedTenses(progress), [progress]);
  const currentQuestion = activeQuestions[currentIndex] ?? null;
  const currentQuestionOptions = useMemo(
    () => (currentQuestion?.choices ? shuffle(currentQuestion.choices) : undefined),
    [currentQuestion]
  );
  const selectedStats = useMemo(() => {
    return selection.selectedTenseIds.map((id) => tenseMap[id]).filter(Boolean);
  }, [selection.selectedTenseIds]);

  const sessionSummary = useMemo(() => {
    const completedAnswers = Object.values(answers);
    const attempted = completedAnswers.length;
    const correct = completedAnswers.filter((item) => item.correct).length;
    return {
      attempted,
      correct,
      accuracy: getAccuracy(correct, attempted),
    };
  }, [answers]);

  function updateTheme() {
    const next: StoredProgress = { ...progress, theme: progress.theme === "dark" ? "light" : "dark" };
    setProgress(next);
    saveProgress(next);
  }

  function toggleTense(tenseId: string) {
    startTransition(() => {
      setSelection((previous) => {
        const exists = previous.selectedTenseIds.includes(tenseId);
        if (exists) {
          return {
            ...previous,
            selectedTenseIds: previous.selectedTenseIds.filter((value) => value !== tenseId),
            mode: previous.mode === "mixed" && previous.selectedTenseIds.length <= 2 ? "quick" : previous.mode,
          };
        }

        if (previous.selectedTenseIds.length >= 4) {
          return previous;
        }

        return {
          ...previous,
          selectedTenseIds: [...previous.selectedTenseIds, tenseId],
        };
      });
    });
  }

  function startSession(mode: TrainerSelection["mode"], options = selection) {
    if (isPlaying && !finishedRef.current && (Object.keys(answers).length || Object.values(drafts).some(Boolean))) {
      if (!window.confirm("Начать заново? Ответы в незаконченной тренировке пропадут.")) return;
    }
    const baseSelection: TrainerSelection = {
      ...options,
      mode: onlyBe ? "tobe_warmup" : mode,
      includeWarmup: !compact && mode !== "tobe_warmup" && mode !== "weak_spots" && options.includeWarmup,
    };
    const nextQuestions = buildQuestionSet(baseSelection, progress);
    if (!nextQuestions.length) return;
    setSession(baseSelection);
    setActiveQuestions(nextQuestions);
    setCurrentIndex(0);
    setAnswers({});
    setDrafts({});
    setHints({});
    finishedRef.current = false;
    track("training_start", { mode: baseSelection.mode, topic: trainingTopic(baseSelection), questions: nextQuestions.length });
    setWordBank(
      Object.fromEntries(
        nextQuestions
          .filter((question) => question.kind === "word_order" && question.words)
          .map((question) => [question.id, shuffle(question.words ?? [])])
      )
    );
    setSessionFinished(false);
  }

  function commitAnswer(value: string) {
    if (!currentQuestion || !value.trim() || answers[currentQuestion.id] || finishedRef.current) return;
    const correct = isCorrectAnswer(currentQuestion, value);
    const attempt = { questionId: currentQuestion.id, value, correct };
    const nextAnswers = { ...answers, [currentQuestion.id]: attempt };
    setAnswers(nextAnswers);
    track("answer_submit", {
      kind: currentQuestion.kind, tense: currentQuestion.tenseId,
      correct: Number(correct), hint: Number(Boolean(hints[currentQuestion.id])),
    });
    // Record a finished session on the final answer, even if the learner closes the tab before viewing the summary.
    if (Object.keys(nextAnswers).length === activeQuestions.length) {
      finishedRef.current = true;
      const completed = activeQuestions.map((question) => ({ question, correct: nextAnswers[question.id].correct }));
      const next = applySessionResult(progress, session, completed);
      setProgress(next);
      saveProgress(next);
      track("training_complete", {
        mode: session.mode, topic: trainingTopic(session), questions: completed.length,
        correct: completed.filter((item) => item.correct).length,
      });
    }
  }

  function nextQuestion() {
    if (!currentQuestion || !answers[currentQuestion.id]) return;
    if (currentIndex === activeQuestions.length - 1) {
      setSessionFinished(true);
      return;
    }
    setCurrentIndex((previous) => previous + 1);
  }

  function resetSelectionToRecommended() {
    setSelection((previous) => ({
      ...previous,
      selectedTenseIds: recommended,
      mode: previous.mode === "mixed" && recommended.length < 2 ? "quick" : previous.mode,
    }));
  }

  function moveWord(questionId: string, word: string) {
    if (answers[questionId]) return;
    setWordBank((previous) => {
      const current = previous[questionId] ?? [];
      const index = current.findIndex((item) => item === word);
      if (index === -1) return previous;
      const next = [...current];
      next.splice(index, 1);
      return { ...previous, [questionId]: next };
    });

    setDrafts((previous) => ({ ...previous, [questionId]: `${previous[questionId] ?? ""} ${word}`.trim() }));
  }

  function undoWord(questionId: string) {
    if (answers[questionId]) return;
    const words = drafts[questionId]?.split(" ") ?? [];
    const word = words.pop();
    if (!word) return;
    setWordBank((previous) => ({ ...previous, [questionId]: [...previous[questionId], word] }));
    setDrafts((previous) => ({ ...previous, [questionId]: words.join(" ") }));
  }

  function resetWordOrder(questionId: string) {
    const question = activeQuestions.find((item) => item.id === questionId);
    if (!question?.words || answers[questionId]) return;
    setWordBank((previous) => ({ ...previous, [questionId]: shuffle(question.words ?? []) }));
    setDrafts((previous) => ({ ...previous, [questionId]: "" }));
  }

  return (
    <div className={styles.page}>
      <section className={`${styles.hero} ${compact ? styles.compactHero : ""} glass`}>
        <div className={styles.heroText}>
          {!compact && <span className="eyebrow">Практика без регистрации</span>}
          <Heading>{compact ? "Проверь себя" : "Английские времена: таблица и тренажёр"}</Heading>
          <p>
            {onlyBe ? "12 вопросов на am, is, are, was и were." : compact
              ? "Реши 6 заданий. После каждого ответа ты увидишь разбор."
              : "Начни с шести вопросов или выбери до четырёх времён в таблице. После каждого ответа ты увидишь объяснение."}
          </p>
          <div className={styles.heroActions}>
            <button className="button button-primary" type="button" disabled={!isPlaying && noTopics}
              onClick={() => {
                if (isPlaying) {
                  stageRef.current?.scrollIntoView({ block: "start" });
                  stageRef.current?.focus({ preventScroll: true });
                } else startSession(initialMode);
              }}>
              {isPlaying ? "Продолжить тренировку" : compact ? "Начать тренировку" : "Начать быстрый тест"}
            </button>
            {compact && !onlyBe && !isPlaying && (
              <button className="button button-outline" onClick={() => startSession("standard")} type="button">
                12 вопросов
              </button>
            )}
            <a className="button button-outline" href={compact ? "#short-rule" : "#tenses"}>
              {compact ? "К правилу и примерам" : "Выбрать времена"}
            </a>
          </div>
          <AnalyticsChoice />
          {noTopics && <p role="status">Для старта выбери хотя бы одно время в таблице.</p>}
          {showStats && <div className={styles.heroPills}>
            <StatPill label="Всего вопросов" value={progress.totalQuestions} />
            <StatPill label="Точность" value={`${getAccuracy(progress.totalCorrect, progress.totalQuestions)}%`} />
            <StatPill label="Серия дней" value={progress.streak} />
          </div>}
        </div>

        {!compact ? <div className={styles.heroAside}>
          <div className={styles.heroHeader}>
            <div>
              <div className={styles.brand}>Tense Trainer</div>
              <p className={styles.brandSubline}>Английский для начинающих</p>
            </div>
            <ThemeToggle theme={progress.theme} onToggle={updateTheme} />
          </div>

          <div className={styles.heroMiniPanel}>
            <h2>{progress.totalQuestions ? "Что повторить" : "С чего начать"}</h2>
            <div className={styles.recommendations}>
              {recommended.map((tenseId) => (
                <button
                  key={tenseId}
                  className={`${styles.recommendationChip} ${
                    selection.selectedTenseIds.includes(tenseId) ? styles.recommendationChipActive : ""
                  }`}
                  aria-pressed={selection.selectedTenseIds.includes(tenseId)}
                  disabled={isFull && !selection.selectedTenseIds.includes(tenseId)}
                  onClick={() => toggleTense(tenseId)}
                  type="button"
                >
                  {tenseMap[tenseId].nameRu}
                </button>
              ))}
            </div>
            <button className="button button-soft" onClick={resetSelectionToRecommended} type="button">
              Выбрать все рекомендации
            </button>
          </div>
        </div> : null}
      </section>

      {children}
      {!compact ? <>
      <section className="section" id="tenses">
        <div className={styles.tableIntro}>
          <div>
            <h2>Таблица 12 времён</h2>
            <p className="muted">Выбери темы для тренировки. Фильтры меняют только вид таблицы.</p>
          </div>

          <div className={styles.filterStack}>
            <div className={styles.filterRow}>
              {tenseFamilies.map((family) => (
                <button
                  key={family.id}
                  aria-pressed={familyFilter === family.id}
                  className={`${styles.filterChip} ${
                    familyFilter === family.id ? styles.filterChipActive : ""
                  }`}
                  onClick={() => startTransition(() => setFamilyFilter(family.id as "all" | TenseFamily))}
                  type="button"
                >
                  {family.label}
                </button>
              ))}
            </div>
            <div className={styles.filterRow}>
              {tensePeriods.map((period) => (
                <button
                  key={period.id}
                  aria-pressed={periodFilter === period.id}
                  className={`${styles.filterChip} ${
                    periodFilter === period.id ? styles.filterChipActive : ""
                  }`}
                  onClick={() => startTransition(() => setPeriodFilter(period.id as "all" | TimePeriod))}
                  type="button"
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.selectionBar}>
          <div role="status">
            <strong>Выбрано {selection.selectedTenseIds.length} из 4</strong>
            <span>{isFull ? "Чтобы добавить другую тему, сначала убери одну из выбранных." :
              selectedStats.map((t) => t.nameRu).join(" · ") || "Добавь хотя бы одно время"}</span>
          </div>
          <a className="button button-secondary" href="#trainer-zone">К тренировке</a>
        </div>
        <div className={`${styles.tenseTableWrap} glass`}>
          <div className={styles.tableDesktop} tabIndex={0} role="region" aria-label="Таблица времён и примеры">
            <table className={styles.tenseTable}>
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Когда использовать</th>
                  <th>+</th>
                  <th>-</th>
                  <th>?</th>
                  <th>В тренажёр</th>
                </tr>
              </thead>
              <tbody>
                {filteredTenses.map((tense) => {
                  const selected = selection.selectedTenseIds.includes(tense.id);
                  const affirmativeExample = getFormExample(tense.examples, "affirmative");
                  const negativeExample = getFormExample(tense.examples, "negative");
                  const questionExample = getFormExample(tense.examples, "question");
                  return (
                    <tr key={tense.id} className={selected ? styles.tableRowActive : undefined}>
                      <td>
                        <strong>{tense.nameRu}</strong>
                        <span>{tense.nameEn}</span>
                      </td>
                      <td>{tense.shortRule}</td>
                      <td>
                        <div className={styles.formCell}>
                          <strong>{tense.formulas.affirmative}</strong>
                          <b>{affirmativeExample.en}</b>
                          <span>{affirmativeExample.ru}</span>
                        </div>
                      </td>
                      <td>
                        <div className={styles.formCell}>
                          <strong>{tense.formulas.negative}</strong>
                          <b>{negativeExample.en}</b>
                          <span>{negativeExample.ru}</span>
                        </div>
                      </td>
                      <td>
                        <div className={styles.formCell}>
                          <strong>{tense.formulas.question}</strong>
                          <b>{questionExample.en}</b>
                          <span>{questionExample.ru}</span>
                        </div>
                      </td>
                      <td>
                        <button
                          className={`${styles.pickButton} ${selected ? styles.pickButtonActive : ""}`}
                          aria-pressed={selected}
                          disabled={isFull && !selected}
                          aria-label={`${selected ? "Убрать" : "Добавить"} ${tense.nameRu}`}
                          onClick={() => toggleTense(tense.id)}
                          type="button"
                        >
                          {selected ? "Выбрано" : "Выбрать"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.tableMobile}>
            {filteredTenses.map((tense) => {
              const selected = selection.selectedTenseIds.includes(tense.id);
              const affirmativeExample = getFormExample(tense.examples, "affirmative");
              const negativeExample = getFormExample(tense.examples, "negative");
              const questionExample = getFormExample(tense.examples, "question");
              return (
                <article key={tense.id} className={styles.tenseCard}>
                  <div className={styles.tenseCardTop}>
                    <div>
                      <h3>{tense.nameRu}</h3>
                      <p>{tense.nameEn}</p>
                    </div>
                    <button
                      className={`${styles.pickButton} ${selected ? styles.pickButtonActive : ""}`}
                      aria-pressed={selected}
                          disabled={isFull && !selected}
                          aria-label={`${selected ? "Убрать" : "Добавить"} ${tense.nameRu}`}
                          onClick={() => toggleTense(tense.id)}
                      type="button"
                    >
                      {selected ? "В наборе" : "Добавить"}
                    </button>
                  </div>
                  <p>{tense.shortRule}</p>
                  <details className={styles.formDetails}>
                    <summary>Формулы и примеры</summary>
                    <dl className={styles.tenseMeta}>
                    <div>
                      <dt>Утвердительная форма</dt>
                      <dd>
                        <strong>{tense.formulas.affirmative}</strong>
                        <span>{affirmativeExample.en}</span>
                        <small>{affirmativeExample.ru}</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Отрицательная форма</dt>
                      <dd>
                        <strong>{tense.formulas.negative}</strong>
                        <span>{negativeExample.en}</span>
                        <small>{negativeExample.ru}</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Вопросительная форма</dt>
                      <dd>
                        <strong>{tense.formulas.question}</strong>
                        <span>{questionExample.en}</span>
                        <small>{questionExample.ru}</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Сигналы</dt>
                      <dd>{tense.signalWords.slice(0, 3).join(", ")}</dd>
                    </div>
                    </dl>
                  </details>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      </> : null}

      {(!compact || currentQuestion) && <section className="section" id="trainer-zone">
        <div className={compact ? styles.lessonLayout : styles.trainerLayout}>
          {!compact && <div className={`${styles.trainerSidebar} glass`}>
            <h2>Настройка тренировки</h2>
            <div className={styles.selectedWrap}>
              {selectedStats.map((tense) => (
                <button key={tense.id} type="button" className={styles.selectedBadge}
                  aria-label={`Убрать ${tense.nameRu} из набора`} onClick={() => toggleTense(tense.id)}>
                  {tense.nameRu} ×
                </button>
              ))}
              <a className={styles.changeTopics} href="#tenses">{noTopics ? "Выбрать времена" : "Изменить темы"}</a>
            </div>
            {selection.mode !== "tobe_warmup" && <label className={styles.toggleRow}>
              <input checked={selection.includeWarmup} type="checkbox"
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setSelection((previous) => ({ ...previous, includeWarmup: checked }));
                }}
              />
              <span>Начать с двух вопросов на to be</span>
            </label>}

            <div className={styles.modeList}>
              {modeOptions.filter((mode) => mode.id !== "mixed" || selectedStats.length > 1).map((mode) => (
                <button
                  key={mode.id}
                  aria-pressed={selection.mode === mode.id}
                  className={`${styles.modeCard} ${
                    selection.mode === mode.id ? styles.modeCardActive : ""
                  }`}
                  onClick={() => setSelection((previous) => ({ ...previous, mode: mode.id }))}
                  type="button"
                >
                  <strong>{mode.label}</strong>
                  <span>{mode.description}</span>
                </button>
              ))}
            </div>

            <div className={styles.modeActions}>
              <button className="button button-primary" disabled={noTopics && selection.mode !== "tobe_warmup"}
                onClick={() => startSession(selection.mode)} type="button">
                {isPlaying ? "Начать заново" : "Начать тренировку"}
              </button>
              {canReview && <button className="button button-outline" onClick={() => startSession("weak_spots")} type="button">
                Повторить ошибки
              </button>}
            </div>
          </div>}

          <div ref={stageRef} tabIndex={-1} aria-label="Тренировка" className={`${styles.trainerStage} glass`}>
            {!currentQuestion && !sessionFinished ? (
              <div className={styles.placeholderStage}>
                <h2>Как проходит тест</h2>
                <p>Выбери ответ, собери предложение из слов или напиши его сам. Подсказку можно открыть в любой момент.</p>
                <p>В зачёт идёт первая попытка. После последнего ответа результат сохранится в этом браузере.</p>
              </div>
            ) : null}

            {currentQuestion && !sessionFinished ? (
              <div className={styles.questionStage}>
                <div className={styles.questionTop}>
                  <div>
                    <span className="eyebrow">{answerToLabel(currentQuestion)}</span>
                    <h2>{currentQuestion.kind === "tense_choice" && !answers[currentQuestion.id] ? "Определи время" : currentQuestion.tenseName}</h2>
                  </div>
                  <div className={styles.progressInfo}>
                    <strong>
                      {currentIndex + 1} / {activeQuestions.length}
                    </strong>
                    <div className={styles.progressBar}>
                      <div
                        className={styles.progressBarValue}
                        style={{ width: `${((currentIndex + 1) / activeQuestions.length) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.questionCard}>
                  <p className={styles.questionPrompt}>
                    {currentQuestion.kind === "error_correction"
                      ? `Исправь ошибку: ${currentQuestion.incorrect}`
                      : currentQuestion.kind === "transform"
                        ? `${currentQuestion.prompt} ${currentQuestion.source}`
                        : currentQuestion.prompt}
                  </p>

                  {hints[currentQuestion.id] && !answers[currentQuestion.id] ? (
                    <div className={styles.clueBox}>
                      <strong>Подсказка</strong>
                      <p>{currentQuestion.clue}</p>
                    </div>
                  ) : !answers[currentQuestion.id] && <button className="button button-outline" type="button" onClick={() => {
                    setHints((previous) => ({ ...previous, [currentQuestion.id]: true }));
                    track("hint_open", { tense: currentQuestion.tenseId });
                  }}>Показать подсказку</button>}

                  {currentQuestionOptions ? (
                    <div className={styles.optionsList}>
                      {currentQuestionOptions.map((choice) => {
                        const active = answers[currentQuestion.id]?.value === choice;
                        return (
                          <button
                            key={choice}
                            className={`${styles.optionButton} ${active ? styles.optionButtonActive : ""}`}
                            onClick={() => commitAnswer(choice)}
                            disabled={Boolean(answers[currentQuestion.id])}
                            type="button"
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  {currentQuestion.kind === "word_order" ? (
                    <div className={styles.wordOrderBox}>
                      <div className={styles.wordResult}>
                        <strong>Твоя версия:</strong>
                        <p>{drafts[currentQuestion.id] || "Пока пусто"}</p>
                      </div>
                      <div className={styles.wordActions}>
                        {(wordBank[currentQuestion.id] ?? []).map((word, index) => (
                          <button
                            key={`${word}-${index}`}
                            className={styles.wordToken}
                            onClick={() => moveWord(currentQuestion.id, word)}
                            disabled={Boolean(answers[currentQuestion.id])}
                            type="button"
                          >
                            {word}
                          </button>
                        ))}
                      </div>
                      <button className="button button-outline" onClick={() => undoWord(currentQuestion.id)}
                        disabled={!drafts[currentQuestion.id] || Boolean(answers[currentQuestion.id])} type="button">
                        Убрать последнее слово
                      </button>
                      <button className="button button-outline" onClick={() => resetWordOrder(currentQuestion.id)} disabled={Boolean(answers[currentQuestion.id])} type="button">
                        Сбросить порядок
                      </button>
                    </div>
                  ) : null}

                  {!currentQuestionOptions && currentQuestion.kind !== "word_order" ? (
                    <form onSubmit={(event) => { event.preventDefault(); commitAnswer(drafts[currentQuestion.id] ?? ""); }} className={styles.answerForm}>
                      <label htmlFor="answer-input">{currentQuestion.kind === "fill_blank" ? "Пропущенная форма" : "Предложение целиком"}</label>
                      <input id="answer-input" autoComplete="off" autoCapitalize="off" spellCheck={false}
                        value={drafts[currentQuestion.id] ?? ""} disabled={Boolean(answers[currentQuestion.id])}
                        onChange={(event) => setDrafts((previous) => ({ ...previous, [currentQuestion.id]: event.target.value }))}
                        placeholder={currentQuestion.kind === "fill_blank" ? "Впиши пропуск" : "Напиши полную форму предложения"} />
                      <button className="button button-primary" type="submit" disabled={Boolean(answers[currentQuestion.id]) || !drafts[currentQuestion.id]?.trim()}>Проверить ответ</button>
                    </form>
                  ) : null}
                  {currentQuestion.kind === "word_order" && !answers[currentQuestion.id] ? (
                    <button className="button button-primary" type="button" disabled={(wordBank[currentQuestion.id]?.length ?? 0) > 0}
                      onClick={() => commitAnswer(drafts[currentQuestion.id] ?? "")}>Проверить предложение</button>
                  ) : null}

                  {answers[currentQuestion.id] ? (
                    <div
                      role="status" aria-live="polite" className={`${styles.feedbackBox} ${
                        answers[currentQuestion.id].correct ? styles.feedbackCorrect : styles.feedbackWrong
                      }`}
                    >
                      <strong>{answers[currentQuestion.id].correct ? "Верно" : "Есть ошибка"}</strong>
                      {!answers[currentQuestion.id].correct && <p>Правильный ответ — <b lang="en">{currentQuestion.answer}</b></p>}
                      <p>{currentQuestion.clue}</p>
                      {currentQuestion.prompt.includes("___") && (
                        <p lang="en">{currentQuestion.prompt.replace("___", currentQuestion.answer)}</p>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className={styles.questionFooter}>
                  <span className="muted">
                    {sessionSummary.attempted ? `Верно с первой попытки — ${sessionSummary.correct} из ${sessionSummary.attempted}` : "Ответь, чтобы продолжить"}
                  </span>
                  <button
                    className="button button-secondary"
                    disabled={!answers[currentQuestion.id]}
                    onClick={nextQuestion}
                    type="button"
                  >
                    {currentIndex === activeQuestions.length - 1 ? "Показать результат" : "Следующий вопрос"}
                  </button>
                </div>
              </div>
            ) : null}

            {sessionFinished ? (
              <div className={styles.resultStage}>
                <span className="eyebrow">Сессия завершена</span>
                <h2>{session.mode === "weak_spots" ? "Слабые места разобраны" : "Тренировка завершена"}</h2>
                <div className={styles.resultHero}>
                  <div>
                    <strong>{sessionSummary.accuracy}%</strong>
                    <span>точность с первой попытки</span>
                  </div>
                  <div>
                    <strong>{sessionSummary.correct}</strong>
                    <span>правильных ответов</span>
                  </div>
                  <div>
                    <strong>{sessionSummary.attempted}</strong>
                    <span>всего вопросов</span>
                  </div>
                </div>

                <div className={styles.resultGrid}>
                  <div className={styles.resultCard}>
                    <strong>Какие времена были в сессии</strong>
                    <p>{[...new Set(activeQuestions.map((q) => q.tenseId === "tobe_warmup" ? "To be" : q.tenseName))].join(", ")}</p>
                  </div>
                  <div className={styles.resultCard}>
                    <strong>Что повторить</strong>
                    <p>{sessionSummary.correct === sessionSummary.attempted
                      ? "Все ответы верны. Попробуй другую тему."
                      : "Открой разбор и сравни свой ответ с правильным."}</p>
                  </div>
                </div>
                {sessionSummary.correct < sessionSummary.attempted && (
                  <details className={styles.review}>
                    <summary>Разбор ошибок ({sessionSummary.attempted - sessionSummary.correct})</summary>
                    {activeQuestions.filter((q) => !answers[q.id].correct).map((q) => (
                      <article key={q.id}>
                        <strong>{q.incorrect ?? q.source ?? q.prompt}</strong>
                        <p>Твой ответ — <s lang="en">{answers[q.id].value}</s></p>
                        <p>Верный ответ — <b lang="en">{q.answer}</b></p>
                        <p>{q.clue}</p>
                      </article>
                    ))}
                  </details>
                )}

                <div className={styles.resultActions}>
                  {session.mode === "weak_spots" && !canReview ? (
                    <button className="button button-primary" onClick={() => startSession(initialMode, { ...selection, selectedTenseIds: initialTenseIds })} type="button">
                      Новый тест
                    </button>
                  ) : (
                    <button className="button button-primary" onClick={() => startSession(session.mode, session)} type="button">
                      Повторить тренировку
                    </button>
                  )}
                  {compact ? <a className="button button-outline" href="#short-rule">Повторить правило</a> :
                    <a className="button button-outline" href="#tenses">Другие времена</a>}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>}

      {showStats && <section className="section">
        <div className={styles.dashboardGrid}>
          <div className={`${styles.dashboardCard} glass`}>
            <span className="eyebrow">Что уже сделано</span>
            <h2>Домашняя панель прогресса</h2>
            <div className={styles.dashboardStats}>
              <StatPill label="Последняя тренировка" value={progress.recentSessions[0]?.label ?? "—"} />
              <StatPill label="Точность всего" value={`${getAccuracy(progress.totalCorrect, progress.totalQuestions)}%`} />
              <StatPill label="Серия" value={`${progress.streak} дн.`} />
            </div>

            <div className={styles.recentSessions}>
              {progress.recentSessions.length === 0 ? (
                <p className="muted">После первой сессии здесь появятся последние тренировки и слабые места.</p>
              ) : (
                progress.recentSessions.map((session) => (
                  <article key={session.id} className={styles.sessionCard}>
                    <div>
                      <strong>{session.label}</strong>
                      <p>{new Date(session.date).toLocaleDateString("ru-RU")}</p>
                    </div>
                    <div>
                      <strong>{session.accuracy}%</strong>
                      <p>{session.selectedTenseIds.map((tenseId) => tenseMap[tenseId]?.nameRu).join(", ") || "To be"}</p>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>

          <div className={`${styles.dashboardCard} glass`}>
            <span className="eyebrow">Точность по временам</span>
            <h2>Результаты по темам</h2>
            {progress.tenseStats.tobe_warmup && <p>To be · верно {progress.tenseStats.tobe_warmup.correct} из {progress.tenseStats.tobe_warmup.attempted}</p>}
            <div className={styles.overviewList}>
              {overviewStats.filter((item) => item.attempted).map((item) => (
                <article key={item.id} className={styles.overviewRow}>
                  <div>
                    <strong>{item.nameRu}</strong>
                    <p>{item.weakPattern ? "Есть ошибки для повторения" : "Все ошибки разобраны"}</p>
                  </div>
                  <div className={styles.overviewMetric}>
                    <strong>{item.accuracy}%</strong>
                    <span>{item.attempted} вопросов</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>}
    </div>
  );
}
