import { TopicLinks } from "@/components/topic-links";
import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";
import { TrainerApp } from "@/components/trainer-app";

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Можно ли тренировать сразу несколько английских времён?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Да. В тренажере можно выбрать до четырех времен и пройти смешанную тренировку в одной сессии.",
      },
    },
    {
      "@type": "Question",
      name: "Подходит ли тренажер для школьников?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Да. Интерфейс рассчитан на школьников 10–14 лет: крупная таблица, короткие подсказки и понятные режимы тренировки.",
      },
    },
    {
      "@type": "Question",
      name: "Есть ли таблица всех 12 времён?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Да. На главной странице есть наглядная таблица всех 12 английских времен с формулами, примерами и сигнальными словами.",
      },
    },
  ],
};

const appSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Tense Trainer",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any",
  inLanguage: "ru",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "RUB",
  },
  description:
    "Тренажер английских времен: таблица всех 12 времен, упражнения, смешанные тренировки и повтор слабых мест.",
  audience: {
    "@type": "EducationalAudience",
    educationalRole: "student",
  },
};

export const metadata = { alternates: { canonical: "/" } };

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }}
      />
      <main>
        <div className="shell">
          <SiteNav />
          <TrainerApp>
            <section aria-labelledby="topics" className="section">
              <h2 id="topics">Упражнения по темам</h2>
              <p className="muted" style={{ margin: ".6rem 0 1rem" }}>Выбери урок, чтобы посмотреть правило, решить задания и разобрать ошибки.</p>
              <TopicLinks />
            </section>
          </TrainerApp>
        </div>

        <section className="section"><div className="shell topic-section glass"><h2>Вопросы о тренажёре</h2>
          {faqSchema.mainEntity.map((item) => <details className="faq-item" key={item.name}><summary>{item.name}</summary><p>{item.acceptedAnswer.text}</p></details>)}
        </div></section>
        <SiteFooter />
      </main>
    </>
  );
}
