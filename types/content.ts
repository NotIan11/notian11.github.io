export type EventCategory =
  | "education"
  | "research"
  | "work"
  | "awards"
  | "personal";

export type SequenceGroup =
  | "chronology"
  | "education"
  | "research"
  | "work"
  | "awards"
  | "personal";

export type EventItem = {
  id: string;
  title: string;
  subtitle: string;
  category: EventCategory;
  institutionName: string;
  institutionLogo: string;
  locationName: string;
  latitude: number;
  longitude: number;
  startDate: string;
  endDate?: string;
  present?: boolean;
  description: string;
  shortLabel: string;
  sequenceGroup?: SequenceGroup;
  priority: number;
  featured: boolean;
  externalLink?: string;
  themeIcon?: string;
  photos?: string[];
  achievements?: string[];
  tags?: string[];
  animationNote?: string;
  journeyGroup?: string;
};

export type CategoryConfig = {
  id: Exclude<EventCategory, "personal">;
  title: string;
  shortTitle: string;
  description: string;
  anchorEventId: string;
  accent: string;
};

export type JourneyStop = {
  id: string;
  title: string;
  subtitle: string;
  locationName: string;
  latitude: number;
  longitude: number;
  startDate: string;
  endDate?: string;
  present?: boolean;
  institutionLogo: string;
  summary: string;
  items: EventItem[];
};
