"use client";

import { useState } from "react";
import { tenseMap } from "@/content/tenses";
import { comparison, families, formula, forms, periods, type Form } from "@/content/matrix";
import type { TenseDefinition, TenseFamily, TimePeriod } from "@/lib/types";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";
import { Guide } from "@/components/site-nav";
import s from "./tense-grid.module.css";

function Timeline({family}: {family: TenseFamily}) {
  return <svg className={s.line} viewBox="0 0 94 22" width="94" height="22" aria-hidden="true">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 11h88m-4-4 4 4-4 4" stroke="currentColor" opacity=".42" strokeWidth="1.7" />
      {family === "simple" && [13,38,63].map(cx => <circle key={cx} cx={cx} cy="11" r="4" fill="currentColor"/>)}
      {family === "continuous" && <>
        <rect x="13" y="6" width="54" height="10" rx="5" fill="currentColor" opacity=".18"/>
        <path d="M14 11H65M14 7v8m51-8v8" stroke="currentColor" strokeWidth="2.4"/>
      </>}
      {family === "perfect" && <>
        <path d="M12 11h46" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4"/>
        <circle cx="60" cy="11" r="8" fill="currentColor"/>
        <path d="m56.7 11 2.2 2.2 4.5-4.6" stroke="var(--surface-strong)" strokeWidth="1.8"/>
      </>}
      {family === "perfect_continuous" && <>
        <path d="M12 11h51" stroke="currentColor" strokeWidth="9" opacity=".16"/>
        <path d="M12 11h50m2-8v16" stroke="currentColor" strokeWidth="2.3"/>
        <circle cx="12" cy="11" r="3" fill="currentColor"/>
      </>}
    </g>
  </svg>;
}

function Details({tense,form,selected,full,onToggle,onStart,onClose}: {
  tense:TenseDefinition; form:Form; selected:boolean; full:boolean;
  onToggle:()=>void; onStart:()=>void; onClose:()=>void;
}) {
  return <Modal label={tense.nameRu} onDismiss={onClose}>
    <div data-period={tense.period} className={s.explainer}>
      <h2 lang="en">{tense.nameRu}</h2>
      <p className={s.ru}>{tense.nameEn}</p>
      <p>{tense.shortRule}</p>
      <div className={s.detailsList}>
        {forms.map(({id,label,icon},i) => <div key={id} data-active={form===id}>
          <div className={s.formName}><Icon name={icon} size={16}/>{label}</div>
          <div className={s.formula}>{formula(tense.id,tense.formulas,id)}</div>
          <strong lang="en">{tense.examples[i].en}</strong>
          <p>{tense.examples[i].ru}</p>
        </div>)}
      </div>
      <p className={s.markers}><b>Слова-подсказки</b> <span lang="en">{tense.signalWords.join(" · ")}</span></p>
      <p className={s.markers}><b>Частая ошибка</b> {tense.commonMistakes[0]}.</p>
      {form==="question" && <p className="muted">S обозначает подлежащее, например she или they.</p>}
      <div className={s.actions}>
        <button type="button" className="button button-outline" disabled={full && !selected} onClick={onToggle}>
          {selected ? "Убрать из набора" : full ? "Уже выбрано 4" : "Добавить в набор"}</button>
        <button type="button" className="button button-primary" onClick={onStart}><Icon name="play" size={16}/>Только это время</button>
      </div>
    </div>
  </Modal>;
}

type GridProps = {
  selected: string[];
  toggle: (id:string) => void;
  startOne: (id:string) => void;
};

export function TenseGrid({selected,toggle,startOne}: GridProps) {
  const [form,setForm] = useState<Form>("affirmative");
  const [period,setPeriod] = useState<TimePeriod>("present");
  const [opened,setOpened] = useState<TenseDefinition | null>(null);
  const [help,setHelp] = useState(false);
  const full = selected.length >= 4;
  return <>
    <div className={s.intro}>
      <div>
        <h1>Английские времена</h1>
        <p>Нажми на время для разбора. <span>Отметь до 4 времён для тренировки.</span><span className={s.shortHint}>Выбери темы галочками.</span></p>
      </div>
      <div className={s.forms} role="group" aria-label="Форма предложения">
        {forms.map(({id,label,icon}) => <button key={id} type="button" aria-pressed={form===id} onClick={()=>setForm(id)}>
          <Icon name={icon} size={16}/>{label}
        </button>)}
      </div>
    </div>
    <div className={s.mobileTabs} role="group" aria-label="Период">
      {periods.map(p => <button type="button" key={p.id} data-period={p.id}
        aria-pressed={period===p.id} onClick={()=>setPeriod(p.id)}>
        <b lang="en">{p.en}</b><span>{p.ru}</span>
      </button>)}
    </div>
    <div className={s.frame}>
      <table className={s.matrix} aria-label="Таблица 12 английских времён">
        <thead><tr>
          <th scope="col" className={s.corner}><button type="button" onClick={()=>setHelp(true)}><Icon name="help" size={17}/>Как читать</button></th>
          {periods.map(p => <th scope="col" key={p.id} data-period={p.id}>
            <div className={s.period}><Icon name={p.id} size={23}/><b lang="en">{p.en}</b><span>{p.ru}</span></div>
          </th>)}
        </tr></thead>
        <tbody>
          {families.map(f => <tr key={f.id}>
            <th className={s.family} scope="row">
              <strong lang="en">{f.en}</strong><span>{f.ru}</span>
              <Timeline family={f.id}/>
            </th>
            {periods.map(p => {
              const id = `${p.id}_${f.id}` as const;
              const t = tenseMap[id];
              const checked = selected.includes(id);
              return <td key={id} data-period={p.id} data-visible={p.id===period} data-selected={checked}>
                <div className={s.entry}>
                  <button type="button" className={s.detail} aria-label={"Правило и примеры — "+t.nameRu} aria-describedby={id+"-example "+id+"-formula"} onClick={()=>setOpened(t)} aria-haspopup="dialog">
                    <strong lang="en">{t.nameRu}</strong>
                    <span id={id+"-example"} className={s.example} lang="en">
                      {comparison(id,form).split(/(\b[Ss]he\b)/).map((part,i) => i===1 ? <span key={i}>{part}</span> : part)}
                    </span>
                    <span id={id+"-formula"} className={s.formula}>{formula(t.id,t.formulas,form)}</span>
                  </button>
                  <button type="button" className={s.pick} aria-label={(checked?"Убрать ":"Добавить ")+t.nameRu}
                    title={checked?"Убрать из тренировки":full?"Сначала убери одно из выбранных времён":"Добавить в тренировку"}
                    aria-pressed={checked} disabled={full&&!checked} onClick={()=>toggle(id)}>
                    <span>{checked && <Icon name="check" size={16}/>}</span>
                  </button>
                </div>
              </td>;
            })}
          </tr>)}
        </tbody>
      </table>
    </div>
    {help && <Guide close={()=>setHelp(false)}/>}
    {opened && <Details tense={opened} form={form} selected={selected.includes(opened.id)} full={full}
      onClose={()=>setOpened(null)} onToggle={()=>{toggle(opened.id);setOpened(null)}}
      onStart={()=>{startOne(opened.id);setOpened(null)}}/>}
  </>;
}
