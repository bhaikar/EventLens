import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { User } from "../models/User.ts";
import { HttpError } from "../middleware/http.ts";

const options = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
let fallback: Promise<string> | undefined;

export async function register(fullName: string, email: string, password: string) {
  const passwordHash = await argon2.hash(password, options);
  try {
    return await User.create({ fullName, email, passwordHash });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new HttpError(409, "Unable to register this email. Try signing in.");
    }
    throw error;
  }
}

export async function authenticate(email: string, password: string) {
  const account = await User.findOne({ email }).select("+passwordHash");
  // Perform a real verification even when the address is unknown.
  fallback ??= argon2.hash(randomBytes(32), options);
  const valid = await argon2.verify(account?.passwordHash ?? await fallback, password);
  if (!valid || !account?.isActive || account.role !== "organiser") {
    throw new HttpError(401, "Invalid email or password.");
  }
  account.lastLoginAt = new Date();
  await account.save();
  return account;
}
