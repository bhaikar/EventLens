import { z } from "zod";

const fullName = z.string().trim().min(1, "Enter your full name.")
  .max(80, "Use up to 80 characters for your name.")
  .regex(/^[^\p{Cc}]+$/u, "Use a single line for your name.");
const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));
const password = z.string().refine((value) => {
  const length = Array.from(value).length;
  return length >= 15 && length <= 128 && !!value.trim();
}, "Use 15 to 128 characters for your password.");

export const registration = z.strictObject({ fullName, email, password });
export const login = z.strictObject({ email, password: z.string().min(1).max(256) });
export const profile = z.strictObject({ fullName });
