import type { Metadata } from "next";
import { HoldemExperience } from "@/components/poker/holdem-experience";
import { HoldemSections } from "@/components/poker/sections";
import { pokerFontClass } from "@/components/poker/fonts";

export const metadata: Metadata = {
  title: "Ian Kim",
  description: "Ian Kim, applied and computational mathematics at Caltech. A portfolio dealt as one hand of hold'em.",
};

// The home page is the hold'em table. The same page is also at /holdem; the
// earlier designs are at /globe, /forecast and /draw.
export default function HomePage() {
  return (
    <main className={pokerFontClass}>
      <HoldemExperience />
      <HoldemSections />
    </main>
  );
}
