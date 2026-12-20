// The deck behind /draw, /holdem and the record on /forecast. Each card is one
// thing worth reading, written from the resume. Text in [BRACKETS] is a
// placeholder to replace or delete.

import { portfolio, type Joker } from "@/data/portfolio";

export type Suit = "spades" | "hearts" | "diamonds" | "clubs";

export type CareerCard = {
  rank: string;
  value: number; // 14 = ace, 13 = king, ...
  suit: Suit;
  short: string; // label for small cards
  title: string;
  body: string;
  meta: string;
  stats?: { value: string; label: string }[]; // the headline numbers
  tags?: string[]; // tools
};

// What each suit stands for.
export const suitCategory: Record<Suit, string> = {
  spades: "School",
  hearts: "Research & ML",
  diamonds: "Built",
  clubs: "Teaching & cards",
};

const VALUES: Record<string, number> = { A: 14, K: 13, Q: 12, J: 11, "10": 10 };

// Rank is how much the card matters. Keep each rank-and-suit pair unique.
function card(
  rank: string,
  suit: Suit,
  short: string,
  title: string,
  body: string,
  meta: string,
  extra: Pick<CareerCard, "stats" | "tags"> = {},
): CareerCard {
  return { rank, value: VALUES[rank], suit, short, title, body, meta, ...extra };
}

export const deck: CareerCard[] = [
  /* 0 */ card("A", "clubs", "Tampa", "South Florida", "Grew up in Tampa. Everything before Caltech happened here.", "Tampa · 2006 — 2025"),
  /* 1 */ card("Q", "hearts", "ISEF", "International Science and Engineering Fair", "Finalist in physics, top 70 in the world.", "2024"),
  /* 2 */ card("Q", "spades", "Chem Olympiad", "U.S. Chemistry Olympiad", "National finalist, top 1,000 in the country.", "2024"),
  /* 3 */ card("K", "clubs", "Tutorium", "Tutorium", "Founder and math educator. Started posting AP Calculus videos, each under five minutes, after my teacher was deployed. 2M+ views and 8K+ followers; they still draw about 10K views a month.", "Online · Jun 2024 — Jun 2025"),
  /* 4 */ card("J", "diamonds", "Hustl", "Hustl", "Software engineer at a UF startup. Built a geolocated task map with clustering for 500+ tasks, and 1k+ auto-generated navigation routes.", "Gainesville · Aug — Sep 2025", { stats: [{ value: "500+", label: "tasks on the map" }, { value: "1k+", label: "routes generated" }], tags: ["React", "Maps APIs"] }),
  /* 5 */ card("A", "spades", "Caltech", "California Institute of Technology", "B.S. Applied & Computational Mathematics, class of 2029. Probability, measure theory, real and functional analysis, reinforcement learning.", "Pasadena · Oct 2025 — Jun 2029"),
  /* 6 */ card("Q", "clubs", "Poker club", "Caltech Poker / Quant Club", "Leadership committee.", "Caltech"),
  /* 7 */ card("K", "hearts", "Gen. models", "Generative Models & LLM Post-Training", "A transformer language model, a GRPO post-training pipeline for math reasoning, a CLIP-style vision transformer and two diffusion models, each built from scratch in PyTorch.", "Python · PyTorch", { stats: [{ value: "4", label: "model families from scratch" }, { value: "256²", label: "guided image generation" }], tags: ["Python", "PyTorch"] }),
  /* 8 */ card("Q", "diamonds", "Tech ELO", "Tech ELO", "Full-stack rating tracker for 100+ pool and ping-pong matches at Caltech. The ELO engine is a PostgreSQL trigger; a two-sided acceptance flow cut conflicting logs by 80%.", "Next.js · Supabase", { stats: [{ value: "100+", label: "matches rated" }, { value: "−80%", label: "conflicting logs" }], tags: ["Next.js", "TypeScript", "Supabase", "PostgreSQL"] }),
  /* 9 */ card("A", "diamonds", "Prosperity", "IMC Prosperity Trading Bot", "Top 2% of about 22,000 teams, top 100 in the US. Market making, pairs and options across 50 products, with a call chain priced by Black-Scholes.", "Python · Prosperity 4", { stats: [{ value: "Top 2%", label: "of about 22,000 teams" }, { value: "50", label: "products traded" }, { value: "+54%", label: "round-four PnL after tuning" }], tags: ["Python"] }),
  /* 10 */ card("A", "hearts", "UCLA", "UCLA, Machine Learning Research", "Policy-gradient control. Derived analytical LQR gradient updates under unknown dynamics that use 154× fewer samples than REINFORCE at a matched budget.", "Los Angeles · Jun 2026 — now", { stats: [{ value: "154×", label: "fewer samples than REINFORCE" }, { value: "3.3×", label: "faster convergence" }, { value: "4", label: "policy-gradient algorithms" }], tags: ["Python"] }),
  /* 11 */ card("K", "diamonds", "Relay", "Relay", "First place at BayHacks. Post-discharge patient monitoring with a per-patient Isolation Forest, calibrated on 71 subjects; it catches 97.6% of two-sigma changes.", "React · Python", { stats: [{ value: "1st", label: "place at BayHacks" }, { value: "97.6%", label: "of two-sigma changes caught" }, { value: "4,453", label: "subject-days of calibration" }], tags: ["React", "Node.js", "Python"] }),
  /* 12 */ card("J", "clubs", "[Next]", "[WHAT'S NEXT]", "[What you are looking for: an internship, a lab, a season.]", "[WHEN]"),
  /* 13 */ card("K", "spades", "Year two", "Year two at Caltech", "Sophomore year in applied & computational mathematics: analysis, probability and reinforcement learning.", "Pasadena · 2026 — 2027"),
];

// /draw: the opening hand (indexes into `deck`) — four aces and a king.
export const openingHand = [5, 10, 9, 0, 3];

// What a card adds to the stack when it is turned over.
export const chipsFor = (entry: CareerCard) => entry.value * 100;

// One thing on the table: either a joker (a trait) or a card (something done).
export type TableItem = {
  id: string;
  kicker: string;
  title: string;
  body: string;
  chips: number;
  joker?: Joker;
  card?: CareerCard;
};

const jokerItem = (joker: Joker): TableItem => ({
  id: joker.name,
  kicker: joker.kicker,
  title: joker.name,
  body: `${joker.effect}. ${joker.detail}`,
  chips: 1500,
  joker,
});

const cardItem = (index: number): TableItem => {
  const entry = deck[index];
  return {
    id: `card-${index}`,
    kicker: `${suitCategory[entry.suit]} · ${entry.meta}`,
    title: entry.title,
    body: entry.body,
    chips: chipsFor(entry),
    card: entry,
  };
};

// The three hands, used by /holdem (as levels) and /forecast (as sections):
// who I am, what I have done, and what I am doing now. A hand holds three to
// five items: three make the flop, a fourth is the turn, a fifth the river.
export const hands: { name: string; note: string; blinds: string; items: TableItem[] }[] = [
  { name: "The player", note: "Who you are sitting with", blinds: "25 / 50", items: portfolio.jokers.map(jokerItem) },
  { name: "The work", note: "What I have built", blinds: "50 / 100", items: [9, 11, 7, 8, 4].map(cardItem) },
  { name: "Now, and next", note: "2026 onward", blinds: "100 / 200", items: [10, 13, 12].map(cardItem) },
];

export const pokerLinks = [
  { label: "Email", href: "mailto:ikim3@caltech.edu" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/ian-kim-891188306/" },
  { label: "GitHub", href: "https://github.com/NotIan11" },
];

// Deck indexes from most to least important: by rank, then by suit.
const SUIT_ORDER: Suit[] = ["spades", "hearts", "diamonds", "clubs"];
export const deckByImportance = deck
  .map((_, id) => id)
  .sort(
    (a, b) =>
      deck[b].value - deck[a].value || SUIT_ORDER.indexOf(deck[a].suit) - SUIT_ORDER.indexOf(deck[b].suit),
  );
export const suitOrder = SUIT_ORDER;
