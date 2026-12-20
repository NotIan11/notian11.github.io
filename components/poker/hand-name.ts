import { suitCategory, type CareerCard } from "@/data/cards";

const PLURAL: Record<number, string> = { 14: "aces", 13: "kings", 12: "queens", 11: "jacks", 10: "tens" };
const SINGLE: Record<number, string> = { 14: "Ace", 13: "King", 12: "Queen", 11: "Jack", 10: "Ten" };

// Names a five-card poker hand the way a dealer would call it.
export function handName(cards: CareerCard[]) {
  const count = new Map<number, number>();
  cards.forEach((card) => count.set(card.value, (count.get(card.value) ?? 0) + 1));
  const groups = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || b - a);
  const top = count.get(groups[0])!;
  const second = groups.length > 1 ? count.get(groups[1])! : 0;
  const high = Math.max(...groups);
  const flush = cards.every((card) => card.suit === cards[0].suit);
  const straight = groups.length === 5 && high - Math.min(...groups) === 4;

  if (flush && straight) return "Straight flush";
  if (top === 4) return `Four of a kind, ${PLURAL[groups[0]]}`;
  if (top === 3 && second === 2) return `Full house, ${PLURAL[groups[0]]} over ${PLURAL[groups[1]]}`;
  if (flush) return `Flush, all ${suitCategory[cards[0].suit].toLowerCase()}`;
  if (straight) return `Straight, ${SINGLE[high].toLowerCase()} high`;
  if (top === 3) return `Three of a kind, ${PLURAL[groups[0]]}`;
  if (top === 2 && second === 2) return `Two pair, ${PLURAL[groups[0]]} and ${PLURAL[groups[1]]}`;
  if (top === 2) return `Pair of ${PLURAL[groups[0]]}`;
  return `${SINGLE[high]} high`;
}
