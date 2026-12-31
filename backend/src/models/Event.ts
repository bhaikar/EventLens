import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

export const categories = ["College Event", "Hackathon", "Wedding", "Birthday",
  "Conference", "Corporate", "Festival", "Concert", "Other"] as const;
export const statuses = ["Draft", "Published", "Archived"] as const;
export const themes = ["Wave", "Sunset", "Bloom"] as const;

const schema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  name: { type: String, required: true, maxlength: 80 },
  description: { type: String, default: "", maxlength: 2000 },
  eventDate: { type: String, required: true },
  venue: { type: String, required: true, maxlength: 100 },
  category: { type: String, enum: categories, required: true },
  coverTheme: { type: String, enum: themes, default: "Wave" },
  status: { type: String, enum: statuses, default: "Draft" },
  allowIndividualDownloads: { type: Boolean, default: true },
  allowBulkDownloads: { type: Boolean, default: true },
  guestAccessEnabled: { type: Boolean, default: false },
  guestLinkExpiresAt: { type: Date, default: null },
  showVenueToGuests: { type: Boolean, default: false },
  syntheticDemo: { type: Boolean, default: false, immutable: true },
  guestNonce: { type: String, select: false },
}, { timestamps: true, bufferCommands: false, autoIndex: false });

schema.index({ ownerId: 1, eventDate: 1, _id: 1 });
schema.index({ ownerId: 1, status: 1, eventDate: 1 });
schema.index({ ownerId: 1, category: 1, eventDate: 1 });
schema.index({ ownerId: 1, createdAt: -1, _id: -1 });
schema.index({ guestNonce: 1 }, { unique: true, sparse: true });

export const Event = model("Event", schema);
export type EventDoc = HydratedDocument<InferSchemaType<typeof schema>>;

export function organiserView(event: EventDoc) {
  const { name, description, eventDate, venue, category, coverTheme, status,
    guestAccessEnabled, guestLinkExpiresAt, showVenueToGuests, createdAt, updatedAt } = event;
  return { id: event.id, name, description, eventDate, venue, category, coverTheme, status,
    guestAccessEnabled, guestLinkExpiresAt, showVenueToGuests, createdAt, updatedAt };
}
