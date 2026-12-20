// Copy, labels and chart markers for the /forecast page. Edit these freely.

export const forecastCopy = {
  headline: ["The past is a line.", "The future is a distribution."],
  tagline: "Applied & computational mathematics, Caltech",
  hint: "DRAG TO MOVE THROUGH TIME · HOVER A FUTURE · CLICK TO FOLLOW IT",
  known: "WHAT'S KNOWN TODAY · OPEN ONE",
  todayTitle: "Sophomore year, and a research problem.",
  todayBody: "Everything to the right of this point is a forecast.",
  futureTitle: "Not yet.",
  futureBody: "Past today the dotted line is one draw out of seventy.",
};

// Where a simulated future ends up, from the top of the chart to the bottom.
export const forecastOutcomes = ["[A trading desk]", "[A research lab]", "[Something nobody predicted]"];

// The dots on the line: only things with a real date. `date` is year-month;
// anything after today is drawn as not-yet-known.
export const forecastMarks = [
  { id: "tutorium", date: "2024-08", when: "2024 — 2025", tag: "TUTORIUM", title: "Tutorium: AP Calculus in under five minutes." },
  { id: "hustl", date: "2025-07", when: "AUG 2025", tag: "HUSTL", title: "Hustl: software engineer at a UF startup." },
  { id: "caltech", date: "2025-10", when: "OCT 2025", tag: "CALTECH", title: "Caltech: applied & computational mathematics." },
  { id: "ucla", date: "2026-06", when: "JUN 2026", tag: "UCLA", title: "UCLA: machine learning research." },
  { id: "graduation", date: "2029-06", when: "JUN 2029", tag: "GRADUATION", title: "Class of 2029: the one point already scheduled." },
];

// The five tiles under the headline: what is known today, which is what the
// forecast is conditioned on. They are not events, so they are not on the line.
// Their content is the same five sections as the hold'em cards (data/holdem.ts),
// matched by id; `art` names a drawing in components/poker/icon-options.tsx.
export const forecastTiles = [
  { id: "me", label: "ME", art: "p-cone" },
  { id: "experience", label: "EXPERIENCE", art: "e-descent" },
  { id: "projects", label: "PROJECTS", art: "b-neural" },
  { id: "awards", label: "AWARDS", art: "p-tail" },
  { id: "interests", label: "INTERESTS", art: "p-die" },
];

export const forecastLinks = [
  { label: "Email", href: "mailto:ikim3@caltech.edu" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/ian-kim-891188306/" },
  { label: "GitHub", href: "https://github.com/NotIan11" },
];
