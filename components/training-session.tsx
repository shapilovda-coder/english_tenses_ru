"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";
import { useProgress } from "@/components/progress";
import { isCorrectAnswer } from "@/lib/answers";
import { track } from "@/lib/analytics";
import { prepareExercise, solution } from "@/lib/exercises";
import { getAccuracy, hasMistakes } from "@/lib/trainer";
import type { ExerciseQuestion, TrainerSelection } from "@/lib/types";
import s from "./training-session.module.css";

export type Session = {
  selection: TrainerSelection;
  questions: ExerciseQuestion[];
};
export type Attempt = {question: ExerciseQuestion; value: string; correct: boolean};

function Prompt({text, answer}: {text:string; answer?:string}) {
  const [before,after] = text.split("___");
  return <p className={s.sentence} lang="en">{before}{after !== undefined &&
    <><span className={s.gap}>{answer || "___"}</span>{after}</>}</p>;
}

function Task({question:q,answer,submit,next,last}: {
  question:ExerciseQuestion; answer?:Attempt; submit:(attempt:Attempt)=>void;
  next:()=>void; last:boolean;
}) {
  const [exercise] = useState(()=>prepareExercise(q));
  const [order,setOrder] = useState<number[]>([]);
  const [hint,setHint] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const title = titleRef.current;
    title?.closest("dialog")?.scrollTo(0,0);
    title?.focus({preventScroll:true});
  },[]);
  useEffect(()=>{
    if (answer) feedbackRef.current?.scrollIntoView({block:"nearest"});
  },[answer]);
  function check(value:string,index?:number) {
    if (answer) return;
    const correct = exercise.type==="spot" ? index===exercise.errorIndex : isCorrectAnswer(q,value);
    track("answer_submit",{kind:q.kind,tense:q.tenseId,correct:Number(correct),hint:Number(hint)});
    submit({question:q,value,correct});
  }
  const title = exercise.type==="spot" ? "Найди ошибку" :
    q.kind==="tense_choice" ? "Определи время" :
    q.kind==="transform" ? (q.answer.endsWith("?") ? "Собери вопрос" : "Собери отрицание") :
    exercise.type==="tiles" ? "Собери предложение" : "Выбери пропущенную форму";
  return <div data-task={exercise.type}>
    <h2 tabIndex={-1} ref={titleRef} className={s.title}>{title}</h2>
    {exercise.type==="tiles" ? <>
      {q.source && <Prompt text={q.source}/>}
      <p className="muted">{q.source ? "Измени исходную фразу." : q.prompt} Нажимай на слова по порядку.</p>
      <div className={s.assembly}>
        <div className={s.built} aria-label="Собранная фраза" aria-live="polite">
          {!order.length && <span>Здесь появится твоя фраза</span>}
          {order.map((idx,pos)=><button type="button" lang="en" key={idx} disabled={!!answer}
            aria-label={"Убрать "+exercise.options[idx]} onClick={()=>setOrder(order.filter((_,i)=>i!==pos))}>
              {exercise.options[idx]}{!answer && <Icon name="close" size={14}/>}
          </button>)}
          {!!order.length && order.length===exercise.options.length && <b>{q.answer.endsWith("?") ? "?" : "."}</b>}
        </div>
        {!answer && <>
          <div className={s.tokens} aria-label="Слова для сборки">
            {exercise.options.map((word,idx)=><button key={idx} type="button" lang="en" disabled={order.includes(idx)}
              onClick={()=>setOrder(prev=>[...prev,idx])}>{word}</button>)}
          </div>
          <div className={s.tileActions}>
            <button type="button" disabled={!order.length} className="text-button" onClick={()=>setOrder([])}><Icon name="retry" size={17}/>Сбросить</button>
            <button type="button" className="button button-primary" disabled={order.length!==exercise.options.length}
              onClick={()=>check(order.map(i=>exercise.options[i]).join(" "))}>Проверить</button>
          </div>
        </>}
      </div>
    </> : exercise.type==="spot" ? <>
      <p className="muted">Нажми на ту часть предложения, где допущена ошибка.</p>
      <div className={s.spot}>
        {exercise.options.map((part,index)=>{
          const target=index===exercise.errorIndex;
          return <button type="button" key={index} lang="en" disabled={!!answer}
            data-state={answer ? target ? "correct" : answer.value===part ? "wrong":undefined : undefined}
            onClick={()=>check(part,index)}>{part}</button>;
        })}
      </div>
    </> : <>
      <Prompt text={q.prompt} answer={answer ? q.answer : undefined}/>
      <div className={s.options}>
        {exercise.options.map((choice,index)=>{
          const correct=isCorrectAnswer(q,choice);
          const chosen=answer?.value===choice;
          return <button type="button" lang="en" key={choice} disabled={!!answer}
            data-state={answer ? correct ? "correct" : chosen ? "wrong" : undefined : undefined}
            onClick={()=>check(choice)}>
            <span>{String.fromCharCode(65+index)}</span>{choice}
            {answer && (chosen || correct) && <Icon name={correct?"check":"close"}/>}
          </button>;
        })}
      </div>
    </>}
    {answer ? <div ref={feedbackRef} className={s.feedback}>
      <div role="status" className={s.explanation} data-right={answer.correct}>
        <strong><Icon name={answer.correct ? "check" : "close"} size={20}/>{exercise.type === "spot"
          ? answer.correct ? "Верно, ошибка здесь!" : "Ошибка в другом фрагменте"
          : answer.correct ? "Верно!" : "Есть ошибка"}</strong>
        <p lang="en">{solution(q)}</p>
        <p>{q.clue}</p>
      </div>
      <button type="button" className="button button-primary" onClick={next}>
        {last?"Показать результат":"Дальше"}<Icon name="forward" size={18}/>
      </button>
    </div> : hint ? <p className={s.hint} role="status"><Icon name="bulb" size={18}/>{q.clue}</p> :
      <button type="button" className="text-button" onClick={()=>{
        setHint(true);track("hint_open",{tense:q.tenseId,kind:q.kind});
      }}><Icon name="bulb" size={18}/>Подсказка</button>}
  </div>;
}

function Score({answers,review,restart,close}: {
  answers:Attempt[]; review:(missed:ExerciseQuestion[])=>void; restart:()=>void; close:()=>void;
}) {
  const correct=answers.filter(a=>a.correct).length;
  const missed=answers.filter(a=>!a.correct);
  const rate=getAccuracy(correct,answers.length);
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{ref.current?.closest("dialog")?.scrollTo(0,0);ref.current?.focus({preventScroll:true})},[]);
  return <div className={s.summary}>
    <div className={s.score} style={{backgroundImage:`conic-gradient(var(--primary) ${rate}%,var(--track) 0)`}}><strong>{rate}%</strong></div>
    <h2 ref={ref} tabIndex={-1}>{rate===100?"Всё верно!":"Тренировка завершена"}</h2>
    <p>Верных ответов — <b>{correct} из {answers.length}</b></p>
    {!!missed.length && <details className={s.review}>
      <summary>Разбор ошибок ({missed.length})</summary>
      {missed.map(({question:q,value})=><div key={q.id}>
        <p>{q.incorrect || q.source || q.prompt}</p>
        <p className={s.wrong}>Твой выбор — <span lang="en">{value}</span></p>
        <strong lang="en">{solution(q)}</strong>
        <p>{q.clue}</p>
      </div>)}
    </details>}
    <div className={s.summaryActions}>
      {!!missed.length && <button type="button" className="button button-primary" onClick={()=>review(missed.map(a=>a.question))}>Повторить ошибки</button>}
      <button type="button" className={"button "+(missed.length ? "button-outline" : "button-primary")} onClick={restart}><Icon name="retry" size={18}/>Ещё раз</button>
      <button type="button" className="text-button" onClick={close}>Готово</button>
    </div>
  </div>;
}

export function TrainingSession({session,onComplete,onStart,onClose}: {
  session:Session; onComplete:(answers:Attempt[])=>void;
  onStart:(next:TrainerSelection, questions?:ExerciseQuestion[])=>void; onClose:()=>void;
}) {
  const [index,setIndex] = useState(0);
  const [answers,setAnswers] = useState<Attempt[]>([]);
  const [exiting,setExiting] = useState(false);
  const submitted=useRef(-1);
  const {questions,selection}=session;
  const total=questions.length;
  const question=questions[index];
  const {progress}=useProgress();
  function submit(attempt:Attempt) {
    if (submitted.current===index) return;
    submitted.current=index;
    const next=[...answers,attempt];
    setAnswers(next);
    if(next.length===total) onComplete(next);
  }
  function dismiss() {
    if (exiting) setExiting(false);
    else if (answers.length && answers.length<total) setExiting(true);
    else onClose();
  }
  const normal = selection.mode==="weak_spots" && !hasMistakes(progress)
    ? {...selection,mode:selection.selectedTenseIds.length ? "quick" as const : "tobe_warmup" as const}
    : selection;
  return <Modal label="Тренировка" wide onDismiss={dismiss}>
    <div className={s.session} hidden={exiting}>
      {question ? <>
        <div className={s.step} aria-live="polite">Задание {index+1} из {total}</div>
        <div className={s.meter} aria-hidden="true">
          {questions.map((q,i)=><span key={q.id} data-step={answers[i] ? answers[i].correct?"right":"miss" : i===index?"current":"next"}/>)}
        </div>
        <Task key={question.id} question={question} answer={answers[index]} submit={submit}
          last={index+1===total} next={()=>setIndex(index+1)}/>
      </> : <Score answers={answers} close={onClose} restart={()=>onStart(normal)}
        review={missed=>onStart({...selection,mode:"weak_spots"},missed)}/>}
    </div>
    {exiting && <div className={s.exit}>
      <h2>Выйти из тренировки?</h2>
      <p>Ответы в незавершённой тренировке не сохранятся.</p>
      <div className={s.summaryActions}>
        <button type="button" className="button button-primary" onClick={()=>setExiting(false)}>Продолжить</button>
        <button type="button" className="button button-outline" onClick={onClose}>Выйти</button>
      </div>
    </div>}
  </Modal>;
}
