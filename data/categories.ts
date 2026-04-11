import { CategoryConfig } from "@/types/content";

export const categoryConfigs: CategoryConfig[] = [
  {
    id: "education",
    title: "Education",
    shortTitle: "Education",
    description: "Academic anchors, schools, and the mathematical backbone.",
    anchorEventId: "caltech-education",
    accent: "rgba(239, 244, 255, 0.9)",
  },
  {
    id: "research",
    title: "Research",
    shortTitle: "Research",
    description: "Labs, investigations, and technically ambitious work.",
    anchorEventId: "pasadena-research",
    accent: "rgba(214, 220, 230, 0.9)",
  },
  {
    id: "work",
    title: "Work Experience",
    shortTitle: "Work",
    description: "Professional roles, internships, and building in the wild.",
    anchorEventId: "la-work",
    accent: "rgba(255, 255, 255, 0.92)",
  },
  {
    id: "awards",
    title: "Awards / Competitions",
    shortTitle: "Awards",
    description: "Selective distinctions and performance milestones.",
    anchorEventId: "competition-awards",
    accent: "rgba(196, 205, 219, 0.88)",
  },
];
