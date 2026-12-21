"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useProgress } from "@/components/progress";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";

const links = [
  ["tenses", "Таблица", "grid"],
  ["topics", "Упражнения", "book"],
  ["progress", "Прогресс", "chart"],
] as const;

export function Guide({close}: {close: () => void}) {
  return <Modal label="Как пользоваться таблицей" onDismiss={close}>
    <h2>Как читать таблицу</h2>
    <div className="guide">
      <p>Посмотри, как меняется один глагол <b lang="en">work</b> (работать). Выбери время действия и найди строку с нужным смыслом.</p>
      <dl>
        <div><dt>Simple</dt><dd>Факт или привычка. <b lang="en">She works every day.</b> Она работает каждый день.</dd></div>
        <div><dt>Continuous</dt><dd>Процесс. <b lang="en">She is working now.</b> Она сейчас работает.</dd></div>
        <div><dt>Perfect</dt><dd>Результат или опыт. <b lang="en">She has worked here before.</b> Она уже работала здесь.</dd></div>
        <div><dt>Perfect Continuous</dt><dd>Длительность. <b lang="en">She has been working for an hour.</b> Она работает уже час.</dd></div>
      </dl>
      <p><b>S</b> — подлежащее (she, they). <b>V1</b> — начальная форма (go), <b>V2</b> — прошедшая (went), <b>V3</b> — причастие прошедшего времени (gone). <b>V-ing</b> — форма с окончанием -ing (going).</p>
      <p>Нажми на название времени, чтобы разобрать примеры с переводом. Галочками отметь до четырёх времён и начни тренировку.</p>
      <button type="button" className="button button-primary" onClick={close}>Понятно</button>
    </div>
  </Modal>;
}

export function SiteNav() {
  const home = usePathname() === "/";
  const [active, setActive] = useState("tenses");
  const [guide, setGuide] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  const {progress, update} = useProgress();
  const dark = progress.theme === "dark";
  useEffect(() => {
    const close = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    const position = () => {
      const current = links.filter(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * .4);
      setActive(current.at(-1)?.[0] ?? "tenses");
    };
    position();
    document.addEventListener("click", close);
    if (home) window.addEventListener("scroll", position, {passive:true});
    return () => { document.removeEventListener("click", close); window.removeEventListener("scroll", position); };
  },[home]);
  const items = links.map(([id,text,icon]) => <Link key={id} href={"/#" + id}
    aria-current={(home ? active === id : id === "topics") ? "location" : undefined}
    onClick={() => { if (menu.current) menu.current.open = false; }}>
    <Icon name={icon} size={18}/>{text}
  </Link>);
  return <header className="site-bar">
    <div className="shell bar-inner">
      <Link href="/" className="wordmark" aria-label="Tense Trainer, главная"><span aria-hidden="true"/>Tense<b>Trainer</b></Link>
      <nav className="nav-wide" aria-label="Разделы сайта">{items}</nav>
      <div className="nav-tools">
        <button type="button" className="icon-btn" aria-label="Как пользоваться таблицей" title="Как пользоваться таблицей" onClick={() => setGuide(true)}><Icon name="help" size={21}/></button>
        <button type="button" className="icon-btn" aria-label={dark ? "Светлая тема" : "Тёмная тема"} title={dark ? "Светлая тема" : "Тёмная тема"}
          onClick={() => update({...progress, theme: dark ? "light" : "dark"})}><Icon name={dark ? "sun" : "moon"} size={21}/></button>
        <details ref={menu} className="nav-small" onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.open = false; }}>
          <summary className="icon-btn" aria-label="Меню"><Icon name="menu" size={22}/></summary>
          <nav aria-label="Разделы сайта">{items}</nav>
        </details>
      </div>
      {guide && <Guide close={() => setGuide(false)} />}
    </div>
  </header>;
}
