import { z } from "zod";
import { categories, statuses, themes } from "../models/Event.ts";

const day = z.iso.date("Choose a valid calendar date.").regex(/^[1-9]/);
const fields = z.strictObject({
  name: z.string().trim().min(1, "Enter an event name.").max(80),
  description: z.string().trim().max(2000),
  eventDate: day,
  venue: z.string().trim().min(1, "Enter a venue.").max(100),
  category: z.enum(categories),
  coverTheme: z.enum(themes),
  showVenueToGuests: z.boolean(),
  guestLinkExpiresAt: z.iso.datetime({ offset: true }).transform(value => new Date(value))
    .refine(value => value.getTime() > Date.now(), "Choose a future expiry time.").nullable(),
});

export const createEvent = fields.partial({
  description: true, coverTheme: true, showVenueToGuests: true, guestLinkExpiresAt: true,
});
export const editEvent = fields.partial().refine(value => Object.keys(value).length > 0,
  "Provide at least one event field.");
export const noFields = z.strictObject({});
const positive = z.string().regex(/^[1-9]\d*$/).transform(Number);
export const listQuery = z.strictObject({
  page: positive.pipe(z.number().max(100000)).default(1),
  limit: positive.pipe(z.number().max(50)).default(9),
  search: z.string().trim().max(100).optional(),
  category: z.enum(categories).optional(),
  status: z.enum(statuses).optional(),
  from: day.optional(),
  to: day.optional(),
  period: z.enum(["Upcoming", "Today", "Past"]).optional(),
  today: day.optional(),
  sort: z.enum(["newest", "oldest", "date", "date-desc", "name"]).default("newest"),
}).refine(q => !q.from || !q.to || q.from <= q.to, "Check the date range.");
export type EventQuery = z.infer<typeof listQuery>;
