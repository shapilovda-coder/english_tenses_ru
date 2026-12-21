const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load-typescript.cjs");
const { buildQuestionSet, defaultProgress, applySessionResult } = load("lib/trainer.ts");
const { tenses } = load("content/tenses.ts");
const { comparisonPractice } = load("content/practice.ts");
const { toBeWarmupQuestions } = load("content/tobe-warmup.ts");
const { normalizeAnswer, isCorrectAnswer } = load("lib/answers.ts");
const selection = { selectedTenseIds: ["present_simple", "past_simple"], mode: "quick", includeWarmup: true };

test("standalone to be has only be questions and counts every answer", () => {
  const mode = { ...selection, mode: "tobe_warmup", includeWarmup: false };
  const questions = buildQuestionSet(mode, defaultProgress);
  assert.equal(questions.length, 12);
  assert.ok(questions.every((q) => q.tenseId === "tobe_warmup"));
  const result = applySessionResult(defaultProgress, mode, questions.map((question) => ({ question, correct: true })));
  assert.equal(result.totalQuestions, 12);
  assert.equal(result.recentSessions[0].accuracy, 100);
});

test("standard session fills twelve unique slots even with one selected core tense", () => {
  for (const ids of [["present_simple"], ["past_simple", "present_continuous"]]) {
    const questions = buildQuestionSet({ ...selection, mode: "standard", selectedTenseIds: ids }, defaultProgress);
    assert.equal(questions.length, 12);
    assert.equal(new Set(questions.map((q) => q.id)).size, 12);
    assert.ok(questions.slice(0, 2).every((q) => q.tenseId === "tobe_warmup"));
  }
});

test("quick mixed practice covers every selected tense without repeated questions", () => {
  const ids = ["present_simple", "past_simple", "present_continuous", "present_perfect"];
  for (let i = 0; i < 20; i++) {
    const questions = buildQuestionSet({ ...selection, selectedTenseIds: ids }, defaultProgress);
    assert.equal(questions.length, 6);
    assert.ok(ids.every((id) => questions.some((q) => q.tenseId === id)));
    assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
  }
});

test("weak spots repeat the error skill rather than unrelated questions from that tense", () => {
  const question = buildQuestionSet({ ...selection, selectedTenseIds: ["present_simple"], includeWarmup: false }, defaultProgress)[0];
  const progress = applySessionResult(defaultProgress, selection, [{ question, correct: false }]);
  const repeated = buildQuestionSet({ ...selection, mode: "weak_spots" }, progress);
  assert.ok(repeated.length > 0);
  assert.ok(repeated.every((q) => q.pattern === question.pattern && q.tenseId === question.tenseId));
  const corrected = applySessionResult(progress, selection, [{ question, correct: true }]);
  assert.equal(corrected.tenseStats[question.tenseId].mistakes[question.pattern], 0);
  assert.equal(progress.tenseStats[question.tenseId].mistakes[question.pattern], 1);
});

test("a correct answer on the same pattern does not erase this round's mistake", () => {
  const mode = { ...selection, selectedTenseIds: ["future_perfect_continuous"], includeWarmup: false };
  const questions = buildQuestionSet(mode, defaultProgress);
  const first = questions.find(a => questions.some(b => a.id !== b.id && a.pattern === b.pattern));
  const second = questions.find(q => q.pattern === first.pattern && q.id !== first.id);
  const result = applySessionResult(defaultProgress, mode, [
    { question: first, correct: false }, { question: second, correct: true }
  ]);
  assert.equal(result.tenseStats[first.tenseId].mistakes[first.pattern], 1);
  const fixed = applySessionResult(result, mode, [{ question: first, correct: true }]);
  assert.equal(fixed.tenseStats[first.tenseId].mistakes[first.pattern], 0);
});

test("comparison practice stays within its topic and includes both target tenses", () => {
  for (const [practiceId, pool] of Object.entries(comparisonPractice)) {
    const ids = [...new Set(pool.map((q) => q.tenseId))];
    const questions = buildQuestionSet({ ...selection, selectedTenseIds: ids, practiceId }, defaultProgress);
    assert.equal(questions.length, 6);
    assert.ok(questions.every((q) => pool.some((p) => p.id === q.id)));
    assert.ok(ids.every((id) => questions.some((q) => q.tenseId === id)));
  }
});

test("answer matching accepts case, punctuation and common negative contractions", () => {
  const q = { answer: "She does not play chess." };
  assert.ok(isCorrectAnswer(q, "  SHE DOESN’T PLAY CHESS! "));
  assert.ok(!isCorrectAnswer(q, "She plays chess."));
  assert.equal(normalizeAnswer("They weren't ready."), "they were not ready");
});

test("question banks have valid unique answers, IDs and word-order tokens", () => {
  const ids = new Set();
  const rows = [...tenses.flatMap((t) => t.exerciseTemplates.map((q) => ({ ...q, id: `${t.id}-${q.id}` }))), ...toBeWarmupQuestions, ...Object.values(comparisonPractice).flat()];
  for (const q of rows) {
    assert.ok(q.answer && q.clue && q.prompt, q.id);
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`); ids.add(q.id);
    if (q.choices) {
      assert.ok(q.choices.some((choice) => normalizeAnswer(choice) === normalizeAnswer(q.answer)), q.id);
      assert.equal(new Set(q.choices.map(normalizeAnswer)).size, q.choices.length, q.id);
    }
    if (q.words) assert.deepEqual(q.words.map(normalizeAnswer).sort(), normalizeAnswer(q.answer).split(" ").sort(), q.id);
  }
});

test("an empty selection never starts a different lesson", () => {
  const empty = { ...selection, selectedTenseIds: [] };
  assert.deepEqual(buildQuestionSet(empty, defaultProgress), []);
  assert.equal(buildQuestionSet({ ...empty, mode: "tobe_warmup" }, defaultProgress).length, 12);
  assert.deepEqual(buildQuestionSet({ ...empty, mode: "weak_spots" }, defaultProgress), []);
  assert.equal(applySessionResult(defaultProgress, empty, []), defaultProgress);
});

test("mistakes from the to be warm-up can be reviewed and cleared", () => {
  const { hasMistakes } = load("lib/trainer.ts");
  const mode = { ...selection, mode: "weak_spots" };
  const question = toBeWarmupQuestions[0];
  const incorrect = applySessionResult(defaultProgress, selection, [{ question, correct: false }]);
  assert.ok(hasMistakes(incorrect));
  const review = buildQuestionSet(mode, incorrect);
  assert.ok(review.length > 0);
  assert.ok(review.every((q) => q.tenseId === question.tenseId && q.pattern === question.pattern));
  const fixed = applySessionResult(incorrect, mode, [{ question, correct: true }]);
  assert.ok(!hasMistakes(fixed));
  assert.deepEqual(buildQuestionSet(mode, fixed), []);
});

test("analytics identifies the chosen practice without sending answers", () => {
  const { trainingTopic } = load("lib/trainer.ts");
  assert.equal(trainingTopic({ ...selection, selectedTenseIds: ["past_perfect", "future_simple"] }), "past_perfect,future_simple");
  assert.equal(trainingTopic({ ...selection, practiceId: "past-simple-vs-present-perfect" }), "past-simple-vs-present-perfect");
  assert.equal(trainingTopic({ ...selection, mode: "tobe_warmup" }), "to-be");
  assert.equal(trainingTopic({ ...selection, mode: "weak_spots" }), "weak_spots");
});

test("all lesson routes return their own questions in quick and extended practice", () => {
  const { topics } = load("content/topics.ts");
  for (const topic of topics) {
    for (const mode of ["quick", "standard"]) {
      const current = { mode: topic.mode ?? mode, selectedTenseIds: topic.tenseIds, includeWarmup: false, practiceId: topic.practiceId };
      const bank = buildQuestionSet(current, defaultProgress);
      assert.equal(bank.length, current.mode === "quick" ? 6 : 12, topic.slug);
      assert.equal(new Set(bank.map(q => q.id)).size, bank.length);
      const expected = topic.mode === "tobe_warmup" ? ["tobe_warmup"] : topic.tenseIds;
      assert.deepEqual(new Set(bank.map(q => q.tenseId)), new Set(expected), topic.slug);
    }
  }
});

test("malformed history is skipped without losing valid results or theme", () => {
  const { readProgress } = load("lib/storage.ts");
  const old = applySessionResult(defaultProgress, selection, [{ question: toBeWarmupQuestions[0], correct: true }]);
  const data = { ...old, theme: "dark", lastPracticedTenseIds: null,
    recentSessions: [null, {}, ...old.recentSessions], tenseStats: { ...old.tenseStats, broken: null } };
  try {
    global.window = { localStorage: { getItem: () => JSON.stringify(data) } };
    const saved = readProgress();
    assert.deepEqual(saved.recentSessions, old.recentSessions);
    assert.deepEqual(saved.tenseStats, old.tenseStats);
    assert.equal(saved.totalCorrect, 1);
    assert.equal(saved.theme, "dark");
    assert.deepEqual(saved.lastPracticedTenseIds, []);
    global.window.localStorage.getItem = () => { throw Error("unavailable"); };
    assert.deepEqual(readProgress(), defaultProgress);
  } finally { delete global.window; }
});

test("every question has a complete response mechanism without text entry", () => {
  const {prepareExercise, solution} = load("lib/exercises.ts");
  const bank = [...tenses.flatMap(t => t.exerciseTemplates.map(row => ({...row, words: row.tiles ?? row.words}))),
    ...toBeWarmupQuestions, ...Object.values(comparisonPractice).flat()];
  assert.equal(bank.length, 208);
  const counts = {choice:0,spot:0,tiles:0};
  for (const q of bank) {
    const e = prepareExercise(q);
    counts[e.type]++;
    assert.ok(e.options.length >= 3, q.id);
    assert.ok(e.options.every(x=>x.trim()), q.id);
    assert.ok(!solution(q).includes("___"));
    if(e.type==="tiles") {
      assert.equal(isCorrectAnswer(q,e.options.join(" ")),false,q.id);
      assert.equal(isCorrectAnswer(q,q.words.join(" ")),true,q.id);
    } else if (e.type==="spot") {
      assert.equal(normalizeAnswer(e.options.join(" ")),normalizeAnswer(q.incorrect));
      const wrong=e.options[e.errorIndex];
      assert.ok(wrong && !(" "+normalizeAnswer(q.answer)+" ").includes(" "+normalizeAnswer(wrong)+" "),q.id);
    } else {
      assert.equal(e.options.filter(x=>isCorrectAnswer(q,x)).length,1,q.id);
    }
  }
  assert.deepEqual(counts, {choice:172,spot:12,tiles:24});
});

test("all twelve tenses work in each sentence form, even when revisiting mistakes",()=>{
  const {forms,comparison,formula} = load("content/matrix.ts");
  const {prepareExercise}=load("lib/exercises.ts");
  const seen=new Set();
  for(const tense of tenses) {
    for(const {id} of forms){
      const label=comparison(tense.id,id);
      assert.ok(label.includes("work") && !seen.has(label));
      assert.equal(label.includes(" not "),id==="negative");
      assert.equal(label.endsWith("?"),id==="question");
      assert.ok(formula(tense.id,tense.formulas,id));
      seen.add(label);
    }
    const selected={...selection,includeWarmup:false,selectedTenseIds:[tense.id]};
    const session=buildQuestionSet(selected,defaultProgress);
    assert.equal(session.length,6);
    assert.deepEqual(new Set(session.map(q=>prepareExercise(q).type)),new Set(["tiles","spot","choice"]));
    const failed=applySessionResult(defaultProgress,selected,session.map(question=>({question,correct:false})));
    const repeat=buildQuestionSet({...selected,mode:"weak_spots"},failed);
    assert.ok(repeat.length);
    assert.ok(repeat.every(q=>q.tenseId===tense.id && prepareExercise(q).options.length));
  }
  assert.equal(seen.size,36);
});

test("the three sample questions on each lesson have selectable answers",()=>{
  const {topics}=load("content/topics.ts");
  for (const topic of topics) {
    const bank=topic.mode==="tobe_warmup"?toBeWarmupQuestions:
      comparisonPractice[topic.practiceId] ?? tenses.filter(t=>topic.tenseIds.includes(t.id)).flatMap(t=>t.exerciseTemplates);
    const valid=bank.filter(q=>q.prompt.includes("___")&&q.choices?.includes(q.answer));
    assert.ok(valid.length>=3,topic.slug);
  }
});
