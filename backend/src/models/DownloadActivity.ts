import { model, Schema } from "mongoose";

export const states = ["started", "completed", "failed", "interrupted"] as const;
export const kinds = ["individual", "zip"] as const;
const activity = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
  guestSessionRef: { type: Schema.Types.ObjectId, ref: "GuestSession", required: true },
  consentRef: { type: Schema.Types.ObjectId, required: true },
  transferId: { type: String, required: true, unique: true },
  downloadType: { type: String, enum: kinds, required: true },
  matchIds: { type: [String], required: true },
  requestedPhotoCount: { type: Number, required: true },
  deliveredPhotoCount: { type: Number, default: 0 },
  status: { type: String, enum: states, default: "started", required: true },
  bytesTransferred: Number,
  startedAt: { type: Date, required: true },
  completedAt: Date,
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false, bufferCommands: false, autoIndex: false });

activity.index({ eventId: 1, guestSessionRef: 1, consentRef: 1, startedAt: -1, transferId: -1 });
activity.index({ eventId: 1, startedAt: -1 });
activity.index({ eventId: 1, status: 1, startedAt: 1 });
export const DownloadActivity = model("DownloadActivity", activity);
