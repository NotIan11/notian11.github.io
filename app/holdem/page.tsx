import type { Metadata } from "next";
import { HoldemExperience } from "@/components/poker/holdem-experience";
import { HoldemSections } from "@/components/poker/sections";
import { pokerFontClass } from "@/components/poker/fonts";

export const metadata: Metadata = {
  title: "Ian Kim — Hold'em.",
  description: "A career played one hand at a time: flop, turn and river.",
};

export default function HoldemPage() {
  return (
    <main className={pokerFontClass}>
      <HoldemExperience />
      <HoldemSections />
    </main>
  );
}
