import Link from "next/link";
import s from "./site-footer.module.css";

export function SiteFooter() {
  return (
    <footer className={s.footer+" shell"}>
      <strong>Tense Trainer</strong>
      <Link href="/#tenses">Таблица времён</Link>
      <Link href="/privacy/">Конфиденциальность</Link>
      <Link href="/contacts/">Контакты</Link>
      <a href="tel:+79055529581">+7 (905) 552-95-81</a>
    </footer>
  );
}
