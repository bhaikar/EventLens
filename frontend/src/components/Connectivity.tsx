import { useEffect, useState } from "react";
import { checkHealth } from "@/lib/api";

export function Connectivity() {
  const [health, setHealth] = useState<Awaited<ReturnType<typeof checkHealth>>>();

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      const result = await checkHealth(controller.signal);
      if (!controller.signal.aborted) setHealth(result);
    }
    void refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="connectivity" role="status" aria-label="Service health">
      {(["backend", "database"] as const).map((key) => {
        const state = !health ? "checking" : health[key] ? "connected" : "disconnected";
        return (
          <span key={key} data-state={state}>
            {key === "backend" ? "Backend" : "Database"} {state}
          </span>
        );
      })}
    </div>
  );
}
