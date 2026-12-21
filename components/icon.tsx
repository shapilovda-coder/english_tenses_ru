const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  book: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14",
  chart: "M4 20v-6a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v6z M10.5 20V5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v15z M17 20v-9a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v9z",
  help: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M9 9a3 3 0 1 1 4.4 2.7Q12 12.4 12 14 M12 17h.01",
  moon: "M20.7 14.1A9 9 0 0 1 10 3.3a9 9 0 1 0 10.7 10.8Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  question: "M7 8a5 5 0 1 1 7 4.6Q12 13.5 12 16 M12 20h.01",
  check: "m5 12 4 4 10-10",
  down: "m6 9 6 6 6-6",
  forward: "M4 12h16M14 6l6 6-6 6",
  right: "m9 6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  play: "M6 4.7A1.5 1.5 0 0 1 8.3 3.4l12 7.3a1.5 1.5 0 0 1 0 2.6l-12 7.3A1.5 1.5 0 0 1 6 19.3Z",
  sliders: "M4 7h3m5 0h8M4 17h8m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  bulb: "M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9H9zM10 21h4",
  retry: "M3 11a9 9 0 1 1 2.3 7M3 5v6h6",
  past: "M3 10a9 9 0 1 1 1 7M3 4v6h6 M12 7v5l-3 2",
  present: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2",
  future: "M21 10a9 9 0 1 0-1 7M21 4v6h-6 M12 7v5l3 2",
  swap: "M3 7h17l-4-4M21 17H4l4 4",
  flag: "M5 21V4c4-5 9 5 15 0v10c-6 5-11-5-15 0",
};

export function Icon({name, size = 20}: {name: keyof typeof paths; size?: number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={name === "play" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "check" ? 2.7 : 1.9} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
