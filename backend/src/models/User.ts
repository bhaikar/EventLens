import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const userSchema = new Schema({
  fullName: { type: String, trim: true, required: true, maxlength: 80 },
  email: { type: String, trim: true, lowercase: true, unique: true, required: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["organiser"], default: "organiser", required: true },
  isActive: { type: Boolean, default: true, required: true },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true, bufferCommands: false, autoIndex: false });

export const User = model("User", userSchema);
export type Account = HydratedDocument<InferSchemaType<typeof userSchema>>;

export function publicUser(user: Account) {
  return {
    id: user.id as string,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLoginAt: user.lastLoginAt,
  };
}
