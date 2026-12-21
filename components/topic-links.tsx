import Link from "next/link";
import { topics } from "@/content/topics";
import { Icon } from "@/components/icon";

const descriptions: Record<string, [string,string,number]> = {
  "present-simple": ["Present Simple", "Привычки, факты и окончания -s и -es", 30],
  "present-continuous": ["Present Continuous", "Что происходит сейчас и когда нужен -ing", 30],
  "past-simple": ["Past Simple", "События в прошлом, did и вторая форма глагола", 30],
  "present-simple-vs-present-continuous": ["Present Simple или Continuous", "Как отличить привычку от процесса", 24],
  "past-simple-vs-present-perfect": ["Past Simple или Present Perfect", "Прошлое событие или результат сейчас", 24],
  "to-be": ["Глагол to be", "Выбор между am, is, are, was и were", 16],
};

export function TopicLinks({ slugs }: { slugs?: string[] }) {
  const shown = slugs ? topics.filter((topic) => slugs.includes(topic.slug)) : topics;
  return <div className="topic-grid">{shown.map((topic) => {
    const [label,sub,count]=descriptions[topic.slug];
    return <Link className="topic-link glass" key={topic.slug} href={`/${topic.slug}/`}>
      <b>{label}<Icon name="forward" size={19}/></b>
      <span>{sub}</span><small>{topic.level} · {count} {count===24?"задания":"заданий"}</small>
    </Link>;
  })}</div>;
}
