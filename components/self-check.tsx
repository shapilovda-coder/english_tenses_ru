"use client";

import { useState } from "react";

export function SelfCheck({prompt, choices, answer, clue}: {
  prompt:string; choices:string[]; answer:string; clue:string;
}) {
  const [picked,setPicked]=useState("");
  return <>
    <strong lang="en">{prompt}</strong>
    <div className="sample-options">
      {choices.map(option=><button type="button" lang="en" key={option}
        aria-pressed={option===picked}
        data-right={option===picked ? option===answer : undefined}
        onClick={()=>setPicked(option)}>{option}</button>)}
    </div>
    <details open={!!picked} key={picked}>
      <summary>{!picked?"Посмотреть ответ":picked===answer?"Верно!":"Посмотри разбор и попробуй ещё раз"}</summary>
      <p lang="en">{prompt.replace("___", answer)}</p>
      <p>{clue}</p>
    </details>
    <span role="status" aria-live="polite" className="check-status">{picked && (picked===answer?"Верно":"Пока неверно")}</span>
  </>;
}
