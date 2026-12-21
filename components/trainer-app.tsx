"use client";

import { useState } from "react";
import { tenseMap } from "@/content/tenses";
import {
  applySessionResult, buildQuestionSet, getAccuracy, getOverviewStats, getRecommendedTenses,
  hasMistakes, trainingTopic,
} from "@/lib/trainer";
import { track } from "@/lib/analytics";
import type { TrainerSelection } from "@/lib/types";
import { AnalyticsChoice } from "@/components/analytics";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";
import { useProgress } from "@/components/progress";
import { TenseGrid } from "@/components/tense-grid";
import { TrainingSession, type Attempt, type Session } from "@/components/training-session";
import s from "./trainer-app.module.css";

const defaultTenseIds = ["present_simple", "past_simple"];
type Props = {
  children?: React.ReactNode;
  initialTenseIds?: string[];
  initialMode?: TrainerSelection["mode"];
  practiceId?: string;
  compact?: boolean;
};

function History({review}: {review:()=>void}) {
  const {progress}=useProgress();
  const stats=getOverviewStats(progress).filter(item=>item.attempted);
  const be=progress.tenseStats.tobe_warmup;
  if (be) stats.push({id:"tobe_warmup",nameRu:"To be",attempted:be.attempted,accuracy:getAccuracy(be.correct,be.attempted),weakPattern:""});
  return <section className="section" aria-labelledby="progress">
    <div className={s.historyHeading}>
      <h2 id="progress">Мой прогресс</h2>
      {hasMistakes(progress) && <button className="button button-outline" type="button" onClick={review}><Icon name="retry" size={17}/>Повторить ошибки</button>}
    </div>
    {!progress.totalQuestions ? <div className={s.empty}>
      <Icon name="chart" size={26}/><p>Заверши первую тренировку, чтобы увидеть статистику. Результаты сохраняются в этом браузере.</p>
      <a href="#tenses" className="text-button">К таблице <Icon name="forward" size={16}/></a>
    </div> : <>
      <div className={s.overview}>
        <div><span>Верные ответы</span><strong>{progress.totalCorrect} из {progress.totalQuestions}</strong></div>
        <div><span>Точность</span><strong>{getAccuracy(progress.totalCorrect,progress.totalQuestions)}%</strong></div>
        <div><span>Дней подряд</span><strong>{progress.streak}</strong></div>
      </div>
      <div className={s.history}>
        <div>
          <h3>По темам</h3>
          {stats.map(item=><div key={item.id} className={s.historyRow}>
            <span lang="en">{item.nameRu}</span><b>{item.accuracy}%</b>
            <progress max={100} value={item.accuracy} aria-label={item.nameRu}/>
          </div>)}
        </div>
        <div>
          <h3>Последние тренировки</h3>
          {progress.recentSessions.map(session=><div key={session.id} className={s.historyRow}>
            <span>{session.selectedTenseIds.map(id=>tenseMap[id]?.nameRu).filter(Boolean).join(", ") || "To be"}</span>
            <b>{session.correct}/{session.attempted}</b>
            <small>{new Date(session.date).toLocaleDateString("ru-RU")} · {session.label}</small>
          </div>)}
        </div>
      </div>
    </>}
  </section>;
}

export function TrainerApp({children,initialTenseIds=defaultTenseIds,initialMode="quick",practiceId,compact=false}:Props) {
  const {progress,update}=useProgress();
  const [selected,setSelected]=useState(initialTenseIds);
  const [count,setCount]=useState(6);
  const [warmup,setWarmup]=useState(false);
  const [settings,setSettings]=useState(false);
  const [session,setSession]=useState<(Session & {id:number}) | null>(null);
  const capacity=selected.reduce((sum,id)=>sum+tenseMap[id].exerciseTemplates.length,0);
  const length=capacity>=12 ? count : 6;
  const mode=length===12 ? "standard" : length===10 ? "mixed" : "quick";
  const config:TrainerSelection={selectedTenseIds:selected,mode:compact?initialMode:mode,includeWarmup:warmup,practiceId};
  function start(next:TrainerSelection, questions=buildQuestionSet(next,progress)) {
    if (!questions.length) return;
    setSettings(false);
    setSession(previous=>({id:(previous?.id??0)+1, selection:next,questions}));
    track("training_start",{mode:next.mode,topic:trainingTopic(next),questions:questions.length});
  }
  function finish(answers:Attempt[]) {
    if (!session) return;
    const updated=applySessionResult(progress,session.selection,answers);
    update(updated);
    track("training_complete",{mode:session.selection.mode,topic:trainingTopic(session.selection),
      questions:answers.length,correct:updated.recentSessions[0].correct});
  }
  function toggle(id:string) {
    setSelected(ids=>ids.includes(id)?ids.filter(i=>i!==id):ids.length>=4?ids:[...ids,id]);
  }
  const review = ()=>start({...config,mode:"weak_spots",includeWarmup:false});
  const chips=selected.map(id=><button type="button" key={id} data-period={tenseMap[id].period}
    aria-label={"Убрать "+tenseMap[id].nameRu+" из набора"} onClick={()=>toggle(id)}>
    {tenseMap[id].nameRu}<Icon name="close" size={16}/>
  </button>);
  const launch = <button type="button" className="button button-primary" disabled={!selected.length} onClick={()=>start(config)}>
    <Icon name="play" size={16}/><span>Начать<span className={s.longLabel}> тренировку</span></span>
  </button>;

  return <>
    {compact ? <div className={s.lessonActions}>
      <button className="button button-primary" type="button" onClick={()=>start(config)}>
        <Icon name="play" size={16}/>Начать · {initialMode==="tobe_warmup"?12:6} заданий
      </button>
      {initialMode!=="tobe_warmup" && <button className="button button-outline" type="button" onClick={()=>start({...config,mode:"standard"})}>12 заданий</button>}
      <a className="text-button" href="#short-rule">К правилу <Icon name="down" size={16}/></a>
    </div> : <>
      <section id="tenses" className={s.board} aria-label="Таблица и выбор времён">
        <TenseGrid selected={selected} toggle={toggle} startOne={id=>start({selectedTenseIds:[id],mode:"quick",includeWarmup:false})}/>
        <div className={s.dock} id="trainer-zone">
          <div className={s.control}>
            <button type="button" className={s.selection} onClick={()=>setSettings(true)} aria-label="Выбранные времена и настройки" aria-haspopup="dialog">
              <span aria-live="polite">Выбрано <b>{selected.length} из 4</b></span>
              <span>{length} заданий <Icon name="down" size={14}/></span>
            </button>
            <div className={s.chips}>{chips.length ? chips : <span>Отметь хотя бы одно время в таблице</span>}</div>
          </div>
          <div className={s.dockButtons}>
            <button className={s.settingsBtn} type="button" aria-label="Настроить тренировку" title="Настроить тренировку" onClick={()=>setSettings(true)} aria-haspopup="dialog">
              <Icon name="sliders" size={19}/><span>{length} заданий</span>
            </button>
            {launch}
          </div>
        </div>
        {selected.length===4 && <p className={s.note} role="status">Чтобы выбрать другое время, сними одну из четырёх галочек.</p>}
        {!selected.length && <p className={s.note} role="status">Поставь галочку рядом с нужным временем или <button type="button" onClick={()=>setSelected(defaultTenseIds)}>верни начальный набор</button>.</p>}
      </section>
      {children}
      <History review={review}/>
    </>}
    <AnalyticsChoice />
    {settings && <Modal label="Настроить тренировку" onDismiss={()=>setSettings(false)}>
      <h2>Настройки тренировки</h2>
      <div className={s.settings}>
        <h3>Выбрано {selected.length} из 4</h3>
        <div className={s.chips}>{chips.length ? chips : <span>Выбери времена в таблице.</span>}</div>
        <div className={s.inline}>
          <button type="button" className="text-button" onClick={()=>setSettings(false)}>К таблице</button>
          <button type="button" className="text-button" onClick={()=>setSelected(getRecommendedTenses(progress))}>Подобрать темы</button>
          {selected.length>0 && <button type="button" className="text-button" onClick={()=>setSelected([])}>Очистить</button>}
        </div>
        <h3>Сколько заданий?</h3>
        <div className={s.count} role="group" aria-label="Количество заданий">
          {[6,10,12].map(n=><button type="button" key={n} aria-pressed={length===n}
            disabled={n>capacity} onClick={()=>setCount(n)}>{n}</button>)}
        </div>
        {capacity===6 && <p className="muted">В этой теме 6 заданий. Для длинной тренировки добавь ещё одно время.</p>}
        <button type="button" className={s.warmup} role="switch" aria-checked={warmup} onClick={()=>setWarmup(!warmup)}>
          <span>Первые два задания на <b lang="en">to be</b></span><i/>
        </button>
        {launch}
        <div className={s.extras}>
          <button type="button" className="button button-outline" onClick={()=>start({...config,mode:"tobe_warmup",selectedTenseIds:[]})}>Только to be</button>
          {hasMistakes(progress) && <button type="button" className="button button-outline" onClick={review}>Повторить ошибки</button>}
        </div>
      </div>
    </Modal>}
    {session && <TrainingSession key={session.id} session={session} onStart={start} onClose={()=>setSession(null)} onComplete={finish}/>}
  </>;
}
