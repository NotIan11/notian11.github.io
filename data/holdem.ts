// The /holdem page: one hand, five cards. Each card is a section of the
// portfolio; clicking it lifts it off the table and shows `title`, `lede` and
// whichever of facts / lists / entries it has. Text in [BRACKETS] is a
// placeholder to replace or delete.

import { deck, type CareerCard } from "@/data/cards";
import { portfolio } from "@/data/portfolio";

export type BoardEntry = {
  title: string;
  meta?: string;
  body?: string;
  stats?: { value: string; label: string }[];
};

export type BoardCard = {
  id: string;
  name: string; // printed on the card
  art: string; // the drawing: p-cone, e-descent, b-neural p-tail, c-toppled (all in icon-options.tsx)
  accent: string; // red or gold
  kicker: string;
  title: string;
  lede: string;
  facts?: { label: string; value: string }[];
  lists?: { label: string; items: string[] }[];
  entries?: BoardEntry[];
  link?: { label: string; href: string };
};

const fromDeck = (index: number, title?: string): BoardEntry => {
  const entry: CareerCard = deck[index];
  return { title: title ?? entry.title, meta: entry.meta, body: entry.body, stats: entry.stats };
};

// In deal order: the first three are the flop, then the turn, then the river.
export const board: BoardCard[] = [
  {
    id: "me",
    name: "Player",
    art: "p-cone",
    accent: "gold",
    kicker: "Flop · 1 of 3 · Me",
    title: "Ian Kim",
    lede: portfolio.about[0],
    facts: portfolio.facts,
    lists: [
      { label: "Coursework", items: portfolio.coursework },
      { label: "Works with", items: portfolio.skills },
    ],
    link: { label: "THE FULL CV (PDF) ↗", href: portfolio.cv },
  },
  {
    id: "experience",
    name: "Experience",
    art: "e-descent",
    accent: "gold",
    kicker: "Flop · 2 of 3 · Work experience",
    title: "Where I have worked.",
    lede: "A research lab, a startup, and a channel I started myself.",
    entries: [
      fromDeck(10, "Machine Learning Research Intern, UCLA"),
      fromDeck(4, "Software Engineer, Hustl"),
      fromDeck(3, "Founder and Math Educator, Tutorium"),
    ],
  },
  {
    id: "projects",
    name: "Projects",
    art: "b-neural",
    accent: "gold",
    kicker: "Flop · 3 of 3 · Projects",
    title: "What I have built.",
    lede: "Four things made outside of class, biggest first.",
    entries: [fromDeck(9), fromDeck(11), fromDeck(7), fromDeck(8)],
  },
  {
    id: "awards",
    name: "Awards",
    art: "p-tail",
    accent: "gold",
    kicker: "Turn · Awards",
    title: "Already banked.",
    lede: "Olympiads, a science fair, a trading competition and a hackathon.",
    entries: portfolio.honors.map((honor) => ({
      title: honor.title,
      body: honor.detail,
      meta: honor.year === "—" ? undefined : honor.year,
    })),
  },
  {
    id: "interests",
    name: "Interests",
    art: "c-toppled",
    accent: "gold",
    kicker: "River · Hobbies and interests",
    title: "Off the clock.",
    lede: "Mostly games with numbers in them.",
    entries: [
      { title: "Poker", body: "On the leadership committee of the Caltech Poker / Quant Club." },
      { title: "Pool and ping-pong", body: "Enough of both at Caltech that I built Tech ELO to keep the ratings honest." },
      { title: "Teaching math", body: "Short AP Calculus videos on Tutorium that still get watched." },
      { title: "[Another interest]", body: "[Something that has nothing to do with math.]" },
    ],
  },
];
