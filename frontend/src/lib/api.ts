const baseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000")
  .replace(/\/+$/, "");

export async function getApi<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${baseUrl}/api/${path}`, {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  });
  if (!response.ok) throw new Error(`API returned HTTP ${response.status}`);
  const body = await response.json();
  if (body?.ok !== true || body.data == null) throw new Error("Invalid API response");
  return body.data;
}

export async function checkHealth(signal: AbortSignal) {
  const check = async (path: string, expected: string) => {
    try {
      const data = await getApi<{ status: string }>(path, signal);
      return data.status === expected;
    } catch {
      return false;
    }
  };
  const [backend, database] = await Promise.all([
    check("health", "running"),
    check("health/db", "connected"),
  ]);
  return { backend, database };
}
