import { withBase } from "@/lib/base-path";
// Everything the portfolio pages show that is not a card. The entries
// themselves live in data/cards.ts (the deck). Written from the resume.

export type Joker = {
  name: string;
  kicker: string;
  art: string;
  accent: string;
  effect: string;
  detail: string;
  figure: string;
  unit: string;
};

export const portfolio = {
  about: [
    "I study applied & computational mathematics at Caltech. Most of what I like sits where probability meets a decision: what you can say about tomorrow from what you know today, and what to do about it.",
    "Right now that means reinforcement-learning research at UCLA, a trading bot that finished in the top 2% of IMC Prosperity, and the Caltech poker and quant club.",
  ],
  summary: "Applied & Computational Mathematics at Caltech, class of 2029",
  cv: withBase("/IanKimResume.pdf"),
  facts: [
    { label: "School", value: "Caltech" },
    { label: "Degree", value: "B.S. Applied & Computational Mathematics" },
    { label: "Class of", value: "2029" },
    { label: "GPA", value: "3.7" },
    { label: "Based in", value: "Pasadena, California" },
  ],
  coursework: [
    "Probability Theory",
    "Measure Theory",
    "Real Analysis",
    "Functional Analysis",
    "Linear Algebra",
    "Reinforcement Learning",
    "Deep Learning",
    "ODEs",
    "PDEs",
  ],
  skills: ["Python", "PyTorch", "MATLAB", "JavaScript", "React", "Node", "SQL", "Google Cloud"],
  // Awards. On /holdem this is the ledger; the other pages show it as a list.
  honors: [
    { title: "IMC Prosperity 4", detail: "Top 100 in the US, top 2% of about 22,000 teams worldwide.", year: "—" },
    { title: "International Science and Engineering Fair", detail: "Finalist in physics, top 70 in the world.", year: "2024" },
    { title: "U.S. Chemistry Olympiad", detail: "National finalist, top 1,000 in the country.", year: "2024" },
    { title: "National Merit Scholarship", detail: "Finalist. 1570 SAT, top 1%.", year: "—" },
    { title: "BayHacks", detail: "First place, for Relay.", year: "—" },
  ],
  // The player, itemised: five traits. On /holdem these are joker cards (the
  // first hand); on /forecast they are the "prior". `art` picks the drawing
  // (integral, curve, spade, play, sun, candles, wave, blank), `accent` its one
  // colour (red or gold), `effect` is the joker's one-line rule, and `figure`
  // plus `unit` is the same trait as a number.
  jokers: <Joker[]>[
    { name: "The Techer", kicker: "Education", art: "integral", accent: "red", effect: "+3.7 GPA", detail: "Applied & Computational Mathematics at Caltech, class of 2029.", figure: "3.7", unit: "GPA in applied & computational mathematics at Caltech" },
    { name: "The Analyst", kicker: "Mathematics", art: "curve", accent: "gold", effect: "×2 when the odds are known", detail: "Probability, measure theory, real and functional analysis.", figure: "9", unit: "courses across probability, analysis and learning" },
    { name: "The Card Player", kicker: "Interest", art: "spade", accent: "red", effect: "Sits on the committee", detail: "Caltech Poker / Quant Club leadership.", figure: "♠", unit: "Poker / Quant Club leadership committee" },
    { name: "The Teacher", kicker: "Teaching", art: "play", accent: "gold", effect: "2M+ views", detail: "AP Calculus in under five minutes, on Tutorium.", figure: "2M+", unit: "views teaching AP Calculus on Tutorium" },
    { name: "The Floridian", kicker: "Origin", art: "sun", accent: "gold", effect: "+19 years of sun", detail: "Grew up in Tampa, Florida.", figure: "19", unit: "years in Tampa before Pasadena" },
  ],
  contactLine: "Research, internships, or a home game. I answer email.",
  email: "ikim3@caltech.edu",
};
