import { categoryConfigs } from "@/data/categories";
import { events } from "@/data/events";
import { CategoryConfig, EventItem, EventCategory, JourneyStop } from "@/types/content";

export function sortEventsChronologically(items: EventItem[]) {
  return [...items].sort((a, b) => {
    const left = new Date(a.startDate).getTime();
    const right = new Date(b.startDate).getTime();
    return left - right;
  });
}

export function getCategoryEvent(category: EventCategory) {
  const config = categoryConfigs.find((entry) => entry.id === category);
  if (!config) {
    return null;
  }

  return events.find((event) => event.id === config.anchorEventId) ?? null;
}

export function getFeaturedMarkers() {
  return categoryConfigs
    .map((config) => ({
      config,
      event: events.find((event) => event.id === config.anchorEventId) ?? null,
    }))
    .filter((entry): entry is { config: CategoryConfig; event: EventItem } => {
      return Boolean(entry.event);
    });
}

export function getChronologyEvents() {
  return sortEventsChronologically(
    events.filter((event) => event.sequenceGroup === "chronology" || event.featured),
  );
}

export function getJourneyStops(): JourneyStop[] {
  const grouped = new Map<string, EventItem[]>();

  for (const event of sortEventsChronologically(events)) {
    const key = event.journeyGroup ?? event.id;
    const list = grouped.get(key) ?? [];
    list.push(event);
    grouped.set(key, list);
  }

  return [...grouped.entries()]
    .map(([id, items]) => {
      const first = items[0];
      const averageLatitude =
        items.reduce((sum, item) => sum + item.latitude, 0) / items.length;
      const averageLongitude =
        items.reduce((sum, item) => sum + item.longitude, 0) / items.length;

      return {
        id,
        title: first.institutionName,
        subtitle:
          items.length > 1
            ? `${items.length} chapters in one location`
            : first.subtitle,
        locationName: first.locationName,
        latitude: averageLatitude,
        longitude: averageLongitude,
        startDate: first.startDate,
        endDate: items.findLast((item) => item.endDate)?.endDate,
        present: items.some((item) => item.present),
        institutionLogo: first.institutionLogo,
        summary:
          items.length > 1
            ? `A grouped stop that can hold multiple experiences in ${first.locationName}, such as education, research, and future additions without splitting them into separate cards.`
            : first.description,
        items,
      } satisfies JourneyStop;
    })
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
}

export function getEventById(eventId: string | null) {
  if (!eventId) {
    return null;
  }
  return events.find((event) => event.id === eventId) ?? null;
}

export function getCategoryById(categoryId: string | null) {
  if (!categoryId) {
    return null;
  }
  return categoryConfigs.find((category) => category.id === categoryId) ?? null;
}
