"use client";
import { useEffect, useState } from "react";
import type { ClientError } from "@/lib/client";

/** Always occupies its space, so messages never shift the layout. */
export default function AlertSlot({ error }: { error: ClientError | null }) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    setLeft(error?.retryAfter ?? 0);
    if (!error?.retryAfter) return;
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [error]);

  const limited = error?.status === 429;
  return (
    <div className="alert-slot" role="alert">
      {!error ? (
        <p className="alert-idle" aria-hidden><span className="led led-green" />Ready</p>
      ) : (
        <div className={`alert ${limited ? "alert-limit" : ""}`}>
          <span className="led led-red" aria-hidden />
          <p>
            <strong>{limited ? "429 · OVERLOAD" : "FAULT"}</strong> {limited && error.retryAfter
              ? left > 0 ? `Too many requests. Ready again in ${left}s.` : "Ready. You can try again."
              : error.message}
          </p>
        </div>
      )}
    </div>
  );
}
