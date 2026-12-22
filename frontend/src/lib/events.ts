export const covers = ["Wave", "Sunset", "Bloom"] as const;
export type EventData = {
  name: string;
  venue: string;
  date: string;
  cover: (typeof covers)[number];
};
export type EventRecord = EventData & { id: string };
export type Filter = "All events" | "Upcoming" | "Past";

export function localDay(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    String(date.getFullYear()).padStart(4, "0"),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-");
}

export function validate(event: EventData): string {
  if (!event.name.trim() || event.name.length > 80)
    return "Enter an event name of up to 80 characters.";
  if (!event.venue.trim() || event.venue.length > 100)
    return "Enter a venue of up to 100 characters.";
  // Date inputs represent calendar days. Avoid converting them through the browser's time zone.
  const day = new Date(event.date + "T00:00:00Z");
  if (
    !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(event.date) ||
    isNaN(day.getTime()) ||
    day.toISOString().slice(0, 10) !== event.date
  )
    return "Choose a valid date.";
  if (!covers.includes(event.cover)) return "Choose a cover.";
  return "";
}

export function selectEvents(
  events: EventRecord[],
  filter: Filter,
  search: string,
  today: string,
) {
  const term = search.toLowerCase().trim();
  return events.filter((event) => {
    const inPeriod =
      filter === "All events" ||
      (filter === "Past" ? event.date < today : event.date >= today);
    return (
      inPeriod &&
      [event.name, event.venue].some((value) =>
        value.toLowerCase().includes(term),
      )
    );
  });
}

export function decodeEvents(raw: string): EventRecord[] {
  const rows = JSON.parse(raw);
  if (
    !Array.isArray(rows) ||
    !rows.every(
      (row) =>
        row &&
        typeof row.id === "string" &&
        row.id &&
        typeof row.name === "string" &&
        typeof row.venue === "string" &&
        typeof row.date === "string" &&
        !validate(row),
    ) ||
    new Set(rows.map((row) => row.id)).size !== rows.length
  ) {
    throw new Error("Invalid event data");
  }
  return rows;
}

export function examples(now = new Date()): EventRecord[] {
  function day(offset: number) {
    const date = new Date(now);
    date.setDate(date.getDate() + offset);
    return localDay(date);
  }
  return [
    {
      id: "sample-1",
      name: "Code Summit",
      venue: "Main Auditorium",
      date: day(7),
      cover: "Wave",
    },
    {
      id: "sample-2",
      name: "Golden Hour Fest",
      venue: "Campus Amphitheatre",
      date: day(20),
      cover: "Sunset",
    },
    {
      id: "sample-3",
      name: "Design Meetup",
      venue: "Studio Hall",
      date: day(-4),
      cover: "Bloom",
    },
  ];
}
