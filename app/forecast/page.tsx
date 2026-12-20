import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ForecastExperience } from "@/components/forecast/forecast-experience";
import { ForecastSections } from "@/components/forecast/forecast-sections";

const geist = Geist({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "Ian Kim — The future is a distribution.",
  description: "A career drawn as one line, and everything after today as a forecast.",
};

export default function ForecastPage() {
  return (
    <main className={`${geist.variable} ${geistMono.variable} bg-[#0a0a0a]`}>
      <ForecastExperience />
      <ForecastSections />
    </main>
  );
}
