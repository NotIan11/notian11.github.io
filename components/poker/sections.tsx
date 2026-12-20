import clsx from "clsx";
import type { ReactNode } from "react";
import { deck, pokerLinks, suitCategory, suitOrder, type CareerCard } from "@/data/cards";
import { portfolio } from "@/data/portfolio";
import { PlayingCard, SUIT_GLYPH, cardSize } from "@/components/poker/playing-card";
import styles from "./poker.module.css";

const GOLD = "#E2C478";

function FaceCard({ card }: { card: CareerCard }) {
  return (
    <span aria-hidden="true" className="relative block flex-none" style={cardSize("md")}>
      <PlayingCard card={card} size="md" faceUp />
    </span>
  );
}

function Heading({ kicker, title, note }: { kicker: string; title: string; note?: string }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
      <div>
        <div className={clsx(styles.mono, "text-xs tracking-[0.14em]")} style={{ color: GOLD }}>
          {kicker}
        </div>
        <h2 className={clsx(styles.serif, "mt-2 text-[clamp(2rem,3.4vw,3rem)] font-normal leading-none tracking-[-0.02em]")}>
          {title}
        </h2>
      </div>
      {note ? <p className={clsx(styles.mono, "max-w-[44ch] text-xs leading-[1.6] text-[#C9D3C2]")}>{note}</p> : null}
    </header>
  );
}

function Entry({ card, children }: { card: CareerCard; children?: ReactNode }) {
  return (
    <>
      {children}
      <div className={clsx(styles.mono, "text-[11px] uppercase tracking-[0.1em]")} style={{ color: GOLD }}>
        {suitCategory[card.suit]}
      </div>
      <h3 className={clsx(styles.serif, "mt-1.5 text-[26px] font-normal leading-[1.08]")}>{card.title}</h3>
      <p className="mt-2 text-[15px] leading-[1.5] text-[#D9D0BB]">{card.body}</p>
      <p className={clsx(styles.mono, "mt-2.5 text-[11px] text-[#C9D3C2]")}>{card.meta}</p>
    </>
  );
}

function About() {
  return (
    <section id="about" className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div>
        <div className={clsx(styles.mono, "text-xs tracking-[0.14em]")} style={{ color: GOLD }}>
          THE PLAYER
        </div>
        <p className={clsx(styles.serif, "mt-3 max-w-[30ch] text-[clamp(1.6rem,2.4vw,2.125rem)] leading-[1.18]")}>
          {portfolio.about[0]}
        </p>
        <p className="mt-5 max-w-[56ch] text-base leading-[1.55] text-[#D9D0BB]">{portfolio.about[1]}</p>
      </div>
      <div>
        <dl>
          {portfolio.facts.map((fact) => (
            <div key={fact.label} className="flex justify-between gap-6 border-t border-[#F3EAD3]/20 py-2.5">
              <dt className={clsx(styles.mono, "pt-0.5 text-[11px] uppercase tracking-[0.1em] text-[#C9D3C2]")}>{fact.label}</dt>
              <dd className="text-right text-[15px]">{fact.value}</dd>
            </div>
          ))}
        </dl>
        <ul className={clsx(styles.mono, "mt-6 flex flex-wrap gap-2 text-xs")}>
          {[...portfolio.coursework, ...portfolio.skills].map((item) => (
            <li key={item} className="rounded-full border border-[#F3EAD3]/35 px-3 py-1.5">
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Honors as a video-poker paytable: what each one "paid".
function Paytable() {
  return (
    <section id="honors">
      <Heading kicker="PAYTABLE" title="What's already paid out." />
      <div className={clsx(styles.mono, "mt-8 rounded-md border-2 bg-black/35 px-6 py-2")} style={{ borderColor: GOLD }}>
        {portfolio.honors.map((honor, index) => (
          <div
            key={honor.title}
            className={clsx(
              "flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-3.5 text-sm",
              index > 0 && "border-t border-[#E2C478]/25",
            )}
          >
            <span className="tracking-[0.08em]" style={{ color: GOLD }}>
              {honor.title}
            </span>
            <span className="flex-1 text-[13px] text-[#D9D0BB]">{honor.detail}</span>
            <span className="text-[13px] text-[#F3EAD3]">{honor.year}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Contact({ title }: { title: string }) {
  return (
    <section id="contact" className="pb-10 text-center">
      <h2 className={clsx(styles.serif, "text-[clamp(2.5rem,4.2vw,3.75rem)] font-normal italic leading-none")}>{title}</h2>
      <p className="mx-auto mt-4 max-w-[44ch] text-base leading-[1.5] text-[#D9D0BB]">{portfolio.contactLine}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a
          href={`mailto:${portfolio.email}`}
          className={clsx(styles.pill, "flex min-h-[52px] items-center bg-[#E2C478] px-8 text-[#1B1608] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_10px_22px_-10px_rgba(0,0,0,0.7)]")}
        >
          {portfolio.email.toUpperCase()}
        </a>
        <a
          href={portfolio.cv}
          target="_blank"
          rel="noreferrer"
          className={clsx(styles.pill, "flex min-h-[52px] items-center border border-[#E2C478] px-7 text-[#E2C478]")}
        >
          CV (PDF) ↗
        </a>
        {pokerLinks
          .filter((link) => link.href.startsWith("http"))
          .map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className={clsx(styles.pill, "flex min-h-[52px] items-center border border-[#F3EAD3]/70 px-7 text-[#F3EAD3]")}
            >
              {link.label.toUpperCase()}
            </a>
          ))}
      </div>
    </section>
  );
}

// /draw, below the hand: the whole deck turned face up, suit by suit, high card first.
export function DrawSections() {
  return (
    <div className={clsx(styles.root, styles.below, "bg-[#072319] px-[54px] pb-16 pt-20")}>
      <div className="mx-auto flex max-w-[1320px] flex-col gap-24">
        <About />
        <section id="deck">
          <Heading
            kicker="THE WHOLE DECK, FACE UP"
            title="Every card, high to low."
            note="Suit is the kind of thing it is. Rank is how much it matters: aces first."
          />
          {suitOrder.map((suit) => {
            const cards = deck.filter((card) => card.suit === suit).sort((a, b) => b.value - a.value);
            return (
              <div key={suit} className="mt-12 border-t border-[#D4B15F]/50 pt-5">
                <div className={clsx(styles.serif, "flex items-baseline gap-3 text-2xl italic")}>
                  <span style={{ color: suit === "hearts" || suit === "diamonds" ? "#E0626B" : "#F3EAD3" }}>
                    {SUIT_GLYPH[suit]}
                  </span>
                  {suitCategory[suit]}
                  <span className={clsx(styles.mono, "text-xs not-italic text-[#C9D3C2]")}>{cards.length} CARDS</span>
                </div>
                <div className="mt-7 grid gap-x-12 gap-y-10 md:grid-cols-2">
                  {cards.map((card) => (
                    <article key={card.rank + card.suit} className="flex gap-6">
                      <FaceCard card={card} />
                      <div className="min-w-0 pt-1">
                        <Entry card={card} />
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
        <Paytable />
        <Contact title="Deal me in." />
      </div>
    </div>
  );
}

// /holdem, below the table: just the way to get in touch.
export function HoldemSections() {
  return (
    <div className={clsx(styles.root, styles.below, "bg-[#0d0a08] px-9 pb-16 pt-28")}>
      <Contact title="Seat open." />
    </div>
  );
}
