import { Bodoni_Moda, DM_Mono, Libre_Franklin } from "next/font/google";

const bodoni = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-bodoni" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono" });
const franklin = Libre_Franklin({ subsets: ["latin"], variable: "--font-franklin" });

export const pokerFontClass = `${bodoni.variable} ${dmMono.variable} ${franklin.variable}`;
