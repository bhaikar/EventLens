import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const schema = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  originalFileName: { type: String, required: true },
  storageKey: { type: String, required: true, immutable: true },
  thumbnailKey: { type: String, required: true, immutable: true },
  previewKey: { type: String, required: true, immutable: true },
  mimeType: { type: String, required: true },
  fileSize: { type: Number, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  checksum: { type: String, required: true, immutable: true },
  thumbnailBytes: { type: Number, default: 0 },
  previewBytes: { type: Number, default: 0 },
  uploadStatus: { type: String, enum: ["Pending", "Uploading", "Completed", "Failed"], default: "Pending" },
  processingStatus: { type: String, enum: ["Pending", "Queued", "Processing", "Retrying", "Ready", "Failed"], default: "Pending" },
  processingVersion: { type: Number, default: 1 },
  processingAttempts: { type: Number, default: 0 },
  dispatchPending: { type: Boolean, default: false },
  queuedAt: Date,
  processingStartedAt: Date,
  processingCompletedAt: Date,
  processingDurationMs: Number,
  queueWaitMs: Number,
  nextRetryAt: Date,
  lastProcessingError: { type: String, maxlength: 140 },
  claim: String,
  leaseUntil: Date,
  derivativesPending: { type: Boolean, default: false },
  deletePending: { type: Boolean, default: false },
}, { timestamps: true, bufferCommands: false, autoIndex: false });

schema.index({ eventId: 1, checksum: 1 }, { unique: true });
schema.index({ ownerId: 1, eventId: 1, createdAt: -1, _id: -1 });
schema.index({ ownerId: 1, eventId: 1, processingStatus: 1, createdAt: -1 });
schema.index({ uploadStatus: 1, processingStatus: 1, deletePending: 1, dispatchPending: -1, createdAt: 1 });
schema.index({ deletePending: 1, updatedAt: 1 });

export const Photo = model("Photo", schema);
export type PhotoDoc = HydratedDocument<InferSchemaType<typeof schema>>;

export function photoView(photo: PhotoDoc) {
  const { originalFileName, fileSize, mimeType, width, height, uploadStatus, processingStatus, createdAt } = photo;
  return { id: photo.id, processingAttempts: photo.processingAttempts, lastProcessingError: photo.lastProcessingError, nextRetryAt: photo.nextRetryAt, originalFileName, fileSize, mimeType, width, height, uploadStatus, processingStatus, createdAt };
}
