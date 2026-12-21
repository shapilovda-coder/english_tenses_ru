import Link from "next/link";
import { TopicLinks } from "@/components/topic-links";

export const metadata = { title: "Страница не найдена | Tense Trainer", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="shell section">
      <section className="topic-section glass">
        <span className="eyebrow">Ошибка 404</span>
        <h1 className="topic-title">Страница не найдена</h1>
        <p>Проверь адрес или <Link href="/">вернись к таблице времён и тесту</Link>.</p>
      </section>
      <section className="section">
        <h2>Упражнения по темам</h2>
        <TopicLinks />
      </section>
    </main>
  );
}
