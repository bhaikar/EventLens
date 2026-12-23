export type Organiser = {
  id: string;
  fullName: string;
  email: string;
  role: "organiser";
  createdAt: string;
  lastLoginAt: string | null;
};

export class AccountError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const api = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

export async function accountRequest(
  action: "me" | "login" | "register" | "logout" | "profile",
  data?: Record<string, string>,
  cookie?: string,
) {
  const read = action === "me";
  const response = await fetch(`${api}/api/v1/auth/${action}`, {
    method: read ? "GET" : action === "profile" ? "PATCH" : "POST",
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: read ? (cookie ? { Cookie: cookie } : {}) : {
      "Content-Type": "application/json", "X-EventLens-Request": "1",
    },
    body: read ? undefined : JSON.stringify(data ?? {}),
  });
  const result = await response.json();
  if (!response.ok || result?.ok !== true) {
    throw new AccountError(response.status, result?.error || "Please try again.");
  }
  return result.data as Organiser | { signedOut: true };
}

export function errorMessage(error: unknown) {
  return error instanceof AccountError && error.status < 500
    ? error.message
    : "The account service is unavailable. Please try again shortly.";
}
