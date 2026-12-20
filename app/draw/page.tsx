import type { Metadata } from "next";
import { DrawExperience } from "@/components/poker/draw-experience";
import { DrawSections } from "@/components/poker/sections";
import { pokerFontClass } from "@/components/poker/fonts";

export const metadata: Metadata = {
  title: "Ian Kim — Five-card draw.",
  description: "A career dealt as a poker hand: hold what you like, draw the rest.",
};

export default function DrawPage() {
  return (
    <main className={pokerFontClass}>
      <DrawExperience />
      <DrawSections />
    </main>
  );
}
