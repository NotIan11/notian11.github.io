# Ian Kim Personal Website

Interactive geographic CV built with Next.js, TypeScript, Tailwind CSS, react-three-fiber, Three.js, and Framer Motion.

This README is the maintenance guide for updating the site content and the main configurable pieces of the experience.

## Run the site locally

From the project root:

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

Useful commands:

```bash
npm run build
npm run typecheck
```

Note: in this repo, `npm run typecheck` works best after `npm run build`, because the TypeScript config expects generated `.next/types` files.

## The main files you will edit

- [`/Users/iankim/Desktop/Programming/Personal Website/data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts)
  The main content file. Add, remove, or edit your CV items here.
- [`/Users/iankim/Desktop/Programming/Personal Website/lib/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/lib/events.ts)
  Groups event items into the journey stops shown on the site.
- [`/Users/iankim/Desktop/Programming/Personal Website/types/content.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/types/content.ts)
  Type definitions for events and grouped journey stops.
- [`/Users/iankim/Desktop/Programming/Personal Website/components/home/personal-website-experience.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/personal-website-experience.tsx)
  Main page experience. This is where the contact text, hero text, timing constants, and interaction behavior live.
- [`/Users/iankim/Desktop/Programming/Personal Website/components/home/scene/globe-scene.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/scene/globe-scene.tsx)
  3D globe rendering, flight-path rendering, dot density, atmosphere, and other visual scene controls.
- [`/Users/iankim/Desktop/Programming/Personal Website/public/logos`](/Users/iankim/Desktop/Programming/Personal%20Website/public/logos)
  Logos used in the journey cards.

## How the current site is structured

The current site is no longer marker-first. It works like this:

1. The landing page shows the globe, title, and `See Ian's Journey`.
2. Pressing that button starts a single chronological journey.
3. Each journey stop can contain one or more experiences at the same location.
4. The card for a stop is scrollable so you can stack multiple experiences in one place.

That means the main thing you will maintain is the event list in `data/events.ts`.

## How to add a new item to the geographic CV

Add a new object to the `events` array in [`data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts).

Each event currently uses this shape:

```ts
{
  id: "unique-id",
  title: "Displayed item title",
  subtitle: "Short descriptor under the title",
  category: "education" | "research" | "work" | "awards" | "personal",
  institutionName: "Header title for the grouped stop",
  institutionLogo: "/logos/example.svg",
  locationName: "Pasadena, California",
  latitude: 34.1377,
  longitude: -118.1253,
  startDate: "2024-09",
  endDate: "2029-06",
  description: "Main body text for the item",
  shortLabel: "Short internal label",
  sequenceGroup: "education",
  priority: 5,
  featured: true,
  achievements: ["Optional tag", "Optional tag"],
  externalLink: "https://example.com",
  tags: ["optional", "tags"],
  journeyGroup: "caltech-pasadena",
}
```

Important fields:

- `id`: must be unique.
- `title`: appears as the item title inside the card.
- `subtitle`: appears directly under the title.
- `institutionName`: often becomes the large stop title at the top of the card.
- `institutionLogo`: path to a file in `public/logos`.
- `locationName`: human-readable location shown in the card.
- `latitude` and `longitude`: used for globe placement.
- `startDate`: controls ordering in the chronology.
- `endDate` or `present`: controls the displayed date range.
- `description`: the main paragraph for that item.
- `journeyGroup`: controls whether the item becomes a new stop or joins an existing stop.

## How to add a brand-new location stop

If the new experience should be its own separate stop on the globe:

1. Add a new event object in [`data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts).
2. Give it a new `journeyGroup` value that is not used by any other event.
3. Set its `latitude` and `longitude` to the real location you want the globe to focus on.
4. Give it the correct `startDate` so it appears in the right place in the chronology.

Example:

```ts
{
  id: "mit-future",
  title: "Graduate Research",
  subtitle: "Applied mathematics and AI systems",
  category: "research",
  institutionName: "MIT",
  institutionLogo: "/logos/mit.svg",
  locationName: "Cambridge, Massachusetts",
  latitude: 42.3601,
  longitude: -71.0942,
  startDate: "2029-09",
  description: "New stop example.",
  shortLabel: "MIT",
  sequenceGroup: "research",
  priority: 5,
  featured: true,
  journeyGroup: "mit-cambridge"
}
```

## How to add another experience under an existing location

If you want multiple things under one card, like a degree and research at Caltech:

1. Add another event object in [`data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts).
2. Reuse the same `journeyGroup` as the existing location.
3. Use similar coordinates for the same place.

Example:

```ts
journeyGroup: "caltech-pasadena"
```

That will place both items under the same journey stop.

Important grouping behavior:

- Grouping is handled in [`lib/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/lib/events.ts).
- Items are sorted chronologically before grouping.
- The first chronological item in a group supplies the stop-level `title`, `logo`, `locationName`, and base summary.
- The grouped stop coordinate is the average of all item coordinates in that group.

Practical advice:

- If multiple items truly represent the same place, keep their coordinates identical or very close together.
- If you want one specific logo and stop title for the whole card, make sure the earliest item in that `journeyGroup` is the one whose `institutionName` and `institutionLogo` you want to use.

## How chronology order is determined

Chronology order comes from `startDate`.

This is handled by [`sortEventsChronologically()` in lib/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/lib/events.ts).

Use date strings in a consistent format like:

- `2024-09`
- `2026-06`
- `2029-09`

If dates are out of order, the journey order will also be wrong.

## How to update current material on existing cards

To revise what already appears on the site, edit the corresponding event object in [`data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts).

Common updates:

- Update `title` for the item name.
- Update `subtitle` for the smaller descriptor.
- Update `description` for the main card text.
- Update `achievements` to show short pill-like highlights.
- Update `externalLink` if you want a link button on the item.
- Update `institutionLogo` if you have a real brand asset now.
- Set `present: true` if the experience is ongoing.

## How to update the contact popup

The contact content is currently hardcoded in [`components/home/personal-website-experience.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/personal-website-experience.tsx).

There are two places to edit:

1. `CONTACT_LINKS`
   This controls the actual list of links shown in the contact panel.

2. The placeholder message inside `ContactPanel`
   Look for this text:

```ts
Placeholder contact message. This panel is ready for a more personal note...
```

Replace it with your real contact note.

You will probably want to update:

- email
- LinkedIn URL
- GitHub URL
- resume/CV link
- the intro message

## How to update the landing page copy

The hero text also lives in [`components/home/personal-website-experience.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/personal-website-experience.tsx).

Look for:

- `Geographic CV`
- the main heading under it
- the short paragraph under that
- the button label `See Ian's Journey`

## How to add or replace logos

1. Put the logo file in [`public/logos`](/Users/iankim/Desktop/Programming/Personal%20Website/public/logos).
2. Point `institutionLogo` to it using a path like:

```ts
institutionLogo: "/logos/caltech.svg"
```

Tips:

- SVG works well when available.
- Keep file names simple and lowercase.
- Try to use transparent-background assets if possible.

## How to change globe and animation behavior

Most global interaction timing lives in [`components/home/personal-website-experience.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/personal-website-experience.tsx) inside the `LAYOUT` constant.

Useful values there:

- `heroScale`
- `journeyScale`
- `travelScale`
- `heroDistance`
- `stopDistance`
- `travelDistance`
- `travelDurationMs`
- `travelPathHoldMs`
- `satelliteOrbitSpeed`

Examples:

- Make transitions slower: increase `travelDurationMs`
- Make the globe zoom in more on stops: lower `stopDistance`
- Make the travel zoom-out stronger: increase `travelDistance`
- Make the contact satellite orbit faster or slower: edit `satelliteOrbitSpeed`

## How to change globe visuals

The 3D scene is in [`components/home/scene/globe-scene.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/scene/globe-scene.tsx).

Useful things to adjust there:

- `LAND_DOT_STEP`
  Lower value = denser land dots
- `OCEAN_DOT_STEP`
  Lower value = denser ocean dots
- `GLOBE_RADIUS`
  Main globe size in the 3D scene
- `ATMOSPHERE_RADIUS`
  Atmosphere shell size
- flight-path `lineWidth`
  Thickness of the journey arc
- orbit ring settings
  Decorative rings around the globe

The grayscale dot globe is generated from:

- [`/Users/iankim/Desktop/Programming/Personal Website/public/textures/earth_atmos_2048.jpg`](/Users/iankim/Desktop/Programming/Personal%20Website/public/textures/earth_atmos_2048.jpg)

If you ever want a different Earth base image, replace that file or update the texture path in `globe-scene.tsx`.

## Coordinates: how to pick them

Use real latitude and longitude values for each event.

Good sources:

- Google Maps
- OpenStreetMap
- Wikipedia for schools, cities, labs, or companies

Tips:

- Use the actual campus or office if you want precise focus.
- Use the city center if the story is about the broader place.
- Reuse the same coordinates for grouped experiences in the same place if you want a clean stop.

## Legacy category config

[`data/categories.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/categories.ts) still exists, but the current live experience is not marker-driven anymore.

Right now:

- the landing page does not use category markers
- the journey is a single chronology

So for normal maintenance, you usually do not need to touch `data/categories.ts`.

## Recommended workflow when you update content

1. Edit [`data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts)
2. Add any needed logo files to [`public/logos`](/Users/iankim/Desktop/Programming/Personal%20Website/public/logos)
3. Update contact text in [`components/home/personal-website-experience.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/personal-website-experience.tsx) if needed
4. Run:

```bash
npm run build
npm run typecheck
```

5. Open the site and check:
   - chronology order
   - stop grouping
   - coordinates
   - logo rendering
   - contact links

## Quick examples

### Add a new research item under Caltech

- Add a new object to [`data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts)
- Set `category: "research"`
- Set `journeyGroup: "caltech-pasadena"`
- Use Pasadena coordinates
- Give it the correct `startDate`

### Add a completely new future destination

- Add a new object to [`data/events.ts`](/Users/iankim/Desktop/Programming/Personal%20Website/data/events.ts)
- Use a brand-new `journeyGroup`
- Add a new logo in [`public/logos`](/Users/iankim/Desktop/Programming/Personal%20Website/public/logos)
- Set the new coordinates and date

### Replace placeholder contact info

- Edit `CONTACT_LINKS` in [`components/home/personal-website-experience.tsx`](/Users/iankim/Desktop/Programming/Personal%20Website/components/home/personal-website-experience.tsx)
- Replace the placeholder paragraph in `ContactPanel`

## If something looks wrong

If a stop appears in the wrong place:

- check `latitude`
- check `longitude`
- make sure grouped items in one place are not averaging far-apart coordinates

If a stop appears in the wrong order:

- check `startDate`

If the wrong logo or location title shows for a grouped stop:

- check which item in that `journeyGroup` is earliest, because the first chronological item supplies the stop header data
