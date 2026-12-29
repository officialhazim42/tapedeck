"use client";
import { useState } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { Preset } from "@/lib/presets";

/** Native radios: Tab enters the group, arrow keys move between formats. */
export default function FormatSelector({ formats, value, onChange, name, searchable = false }: {
  formats: Preset[];
  value: string;
  onChange: (id: string) => void;
  name: string;
  searchable?: boolean;
}) {
  const [filter, setFilter] = useState("");
  const needle = useDebouncedValue(filter).trim().toLowerCase();
  const shown = formats.filter((f) => `${f.label} ${f.kind}`.toLowerCase().includes(needle));

  return (
    <fieldset className="formats">
      <legend>Output format</legend>
      {searchable && (
        <input className="slot-input small" type="search" placeholder="Filter: mp3, 720, audio…" aria-label="Filter formats"
          value={filter} onChange={(e) => setFilter(e.target.value)} />
      )}
      <div className={`format-grid ${searchable ? "tall" : ""}`}>
        {shown.map((f) => (
          <label key={f.id} className="key">
            <input type="radio" name={name} value={f.id} checked={value === f.id} onChange={() => onChange(f.id)} />
            <span>{f.label}</span>
          </label>
        ))}
        {!shown.length && <p className="muted">{formats.length ? "No format matches." : "Load a video to see formats."}</p>}
      </div>
    </fieldset>
  );
}
