import { Types, type QueryFilter } from "mongoose";
import { Event, organiserView, type EventDoc } from "../models/Event.ts";
import { HttpError } from "../middleware/http.ts";
import type { EventQuery } from "../validators/event.validator.ts";

export function owned(ownerId: Types.ObjectId, id: unknown) {
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) throw new HttpError(404, "Event not found.");
  return { ownerId, _id: new Types.ObjectId(id) };
}

export function found(event: EventDoc | null) {
  if (!event) throw new HttpError(404, "Event not found.");
  return event;
}

const sorts = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  date: { eventDate: 1, _id: 1 },
  "date-desc": { eventDate: -1, _id: -1 },
  name: { name: 1, _id: 1 },
} as const;

export async function listEvents(ownerId: Types.ObjectId, q: EventQuery) {
  const filter: QueryFilter<EventDoc> = { ownerId };
  const today = q.today ?? new Date().toISOString().slice(0, 10);
  if (q.category) filter.category = q.category;
  if (q.status) filter.status = q.status;
  if (q.search) {
    const literal = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: literal }, { venue: literal }];
  }
  const range = {
    ...(q.from && { $gte: q.from }), ...(q.to && { $lte: q.to }),
    ...(q.period === "Upcoming" && { $gt: today }),
    ...(q.period === "Past" && { $lt: today }),
    ...(q.period === "Today" && { $eq: today }),
  };
  if (Object.keys(range).length) filter.eventDate = range;
  const [rows, total, counts] = await Promise.all([
    Event.find(filter).sort(sorts[q.sort]).skip((q.page - 1) * q.limit).limit(q.limit),
    Event.countDocuments(filter),
    Event.aggregate([
      { $match: { ownerId } },
      { $group: {
        _id: null, total: { $sum: 1 },
        published: { $sum: { $cond: [{ $eq: ["$status", "Published"] }, 1, 0] } },
        upcoming: { $sum: { $cond: [{ $gt: ["$eventDate", today] }, 1, 0] } },
        archived: { $sum: { $cond: [{ $eq: ["$status", "Archived"] }, 1, 0] } },
      } },
      { $project: { _id: 0 } },
    ]),
  ]);
  return {
    items: rows.map(organiserView), total, page: q.page, pages: Math.ceil(total / q.limit),
    stats: counts[0] ?? { total: 0, published: 0, upcoming: 0, archived: 0 },
  };
}
