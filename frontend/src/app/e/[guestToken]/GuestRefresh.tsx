"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function GuestRefresh({ offline }: { offline: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (!document.hidden) router.refresh(); };
    const timer = setInterval(refresh, 30000);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return offline ? <button className="primary" onClick={() => router.refresh()}>Retry</button> : null;
}
