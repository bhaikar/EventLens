import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { notice } from "../config/guest.ts";

// Bounded subdocuments share the session lifetime. A single conditional write can
// revoke consent, cancel a request and remove all results on standalone MongoDB.
const consentRecord = new Schema({
  _id: { type: Schema.Types.ObjectId, auto: true, required: true },
  version: { type: String, required: true },
  purpose: { type: String, required: true },
  status: { type: String, enum: ["Pending", "Accepted", "Declined", "Withdrawn"], default: "Pending" },
  acceptedAt: Date, declinedAt: Date, withdrawnAt: Date,
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

const photoMatch = new Schema({
  key: { type: String, required: true },
  fixture: { type: String, required: true },
  status: { type: String, enum: ["Available", "Removed", "Reported"], default: "Available" },
}, { _id: false });

const discoveryRequest = new Schema({
  key: { type: String, required: true },
  persona: { type: String, enum: ["Mira", "Leo", "Noor"], required: true },
  provider: { type: String, default: "local_mock" },
  attempts: { type: Number, default: 0 },
  status: { type: String, enum: ["Pending", "Queued", "Processing", "Completed", "Failed", "Cancelled"], default: "Pending" },
  startedAt: Date, completedAt: Date, errorReason: String,
  expiresAt: { type: Date, required: true },
  matches: [photoMatch],
}, { timestamps: true, _id: false });

const schema = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  invitationVersion: { type: String, required: true },
  sessionTokenHash: { type: String, required: true },
  context: { type: String, required: true },
  status: { type: String, enum: ["Active", "Revoked"], default: "Active" },
  expiresAt: { type: Date, required: true }, lastAccessedAt: { type: Date, default: Date.now }, revokedAt: Date,
  consent: { type: consentRecord, required: true },
  discovery: discoveryRequest,
  completed: { type: Number, default: 0 },
  failed: { type: Number, default: 0 },
  reports: { type: Number, default: 0 },
}, { timestamps: true, bufferCommands: false, autoIndex: false });

schema.index({ sessionTokenHash: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ eventId: 1, status: 1, expiresAt: 1 });
schema.index({ "discovery.key": 1 }, { unique: true, sparse: true });
schema.index({ "discovery.status": 1, expiresAt: 1 });
export const GuestSession = model("GuestSession", schema);
export type Guest = HydratedDocument<InferSchemaType<typeof schema>>;
export type Discovery = NonNullable<Guest["discovery"]>;

export const active = () => ({ status: "Active" as const, expiresAt: { $gt: new Date() } });
export const permitted = () => ({
  ...active(), "consent.status": "Accepted" as const, "consent.version": notice.version,
  "consent.purpose": notice.purpose, "consent.expiresAt": { $gt: new Date() },
});
export function validNotice(guest: Guest) {
  const c = guest.consent;
  return c.version === notice.version && c.purpose === notice.purpose && +c.expiresAt > Date.now();
}
