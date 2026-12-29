"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

export default function ThemeSwitch({ initial }: { initial?: "light" | "dark" }) {
  const [theme, setTheme] = useState(initial);
  useEffect(() => {
    if (!initial) setTheme(window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }, [initial]);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    // HttpOnly cookie, so the server must set it.
    void api("/api/theme", { method: "POST", body: JSON.stringify({ theme: next }) }).catch(() => {});
  }

  return (
    <button type="button" className="switch" role="switch" aria-checked={theme === "dark"} aria-label="Dark theme" onClick={toggle}>
      <span aria-hidden>☀</span>
      <span className="track" aria-hidden><span className="knob" /></span>
      <span aria-hidden>☾</span>
    </button>
  );
}
