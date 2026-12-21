import Link from "next/link";

const lessons = [
  ["present-simple", "Present Simple"],
  ["present-continuous", "Present Continuous"],
  ["past-simple", "Past Simple"],
  ["to-be", "To be"],
  ["present-simple-vs-present-continuous", "Simple или Continuous"],
  ["past-simple-vs-present-perfect", "Past Simple или Present Perfect"],
] as const;

export function SiteNav() {
  const links = lessons.map(([slug, name]) => <Link key={slug} href={`/${slug}/`}>{name}</Link>);
  return (
    <nav className="lesson-nav" aria-label="Учебные темы">
      <Link href="/#tenses" className="table-link">Таблица 12 времён</Link>
      <div className="all-lessons">{links}</div>
      <details>
        <summary>Упражнения</summary>
        <div>{links}</div>
      </details>
    </nav>
  );
}
