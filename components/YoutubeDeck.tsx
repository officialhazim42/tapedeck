"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { api, ClientError } from "@/lib/client";
import type { Metadata } from "@/lib/types";
import AlertSlot from "./AlertSlot";
import FormatSelector from "./FormatSelector";
import type { StartJob } from "./Workbench";

const clock = (s: number) =>
  `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function YoutubeDeck({ start }: { start: StartJob }) {
  const [url, setUrl] = useState("");
  const [meta, setMeta] = useState<Metadata | null>(null);
  const [preset, setPreset] = useState("mp3-192");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ClientError | null>(null);
  const request = useRef(0);

  async function fetchMeta(value: string) {
    const id = ++request.current;
    setLoading(true);
    setError(null);
    setMeta(null);
    try {
      const m = await api<Metadata>("/api/metadata", { method: "POST", body: JSON.stringify({ url: value }) });
      if (id !== request.current) return; // a newer paste wins
      setMeta(m);
      setPreset((p) => (m.formats.some((f) => f.id === p) ? p : m.formats[0].id));
    } catch (e) {
      if (id === request.current) setError(e as ClientError);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  async function convert() {
    if (!meta) return;
    setError(null);
    const f = meta.formats.find((x) => x.id === preset)!;
    try {
      await start(
        { source: "youtube", title: meta.title, thumbnail: meta.thumbnail, preset: f },
        () => api("/api/convert", { method: "POST", body: JSON.stringify({ url: meta.url, presetId: preset }) }),
      );
    } catch (e) {
      setError(e as ClientError);
    }
  }

  return (
    <section className="panel" aria-labelledby="yt-h">
      <h2 id="yt-h" className="engraved"><span className="led led-green" aria-hidden /> Tuner · YouTube link</h2>
      <form className="url-row" onSubmit={(e) => { e.preventDefault(); void fetchMeta(url); }}>
        <input
          className="slot-input" type="url" required inputMode="url" aria-label="YouTube video URL"
          placeholder="https://www.youtube.com/watch?v=…" value={url}
          onChange={(e) => setUrl(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text").trim();
            if (/^https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//.test(text)) {
              e.preventDefault();
              setUrl(text);
              void fetchMeta(text);
            }
          }}
        />
        <button className="btn" type="submit" disabled={loading}>Load tape</button>
      </form>

      <div className="screen preview" aria-live="polite" aria-busy={loading}>
        <div className="thumb">
          {loading ? <div className="skeleton fill" /> : meta ? (
            <Image src={meta.thumbnail} alt={`Thumbnail of ${meta.title}`} width={480} height={270} sizes="(max-width: 900px) 90vw, 240px" priority />
          ) : <span>NO SIGNAL</span>}
        </div>
        <div className="readout">
          {loading ? (
            <>
              <span className="sr-only">Loading video details</span>
              <div className="skeleton line" /><div className="skeleton line short" /><div className="skeleton line short" />
            </>
          ) : meta ? (
            <>
              <p className="title" title={meta.title}>{meta.title}</p>
              <p>TIME {clock(meta.duration)}</p>
              <p>{meta.demo ? "DEMO MODE · test clip output" : `${meta.formats.length} FORMATS`}</p>
            </>
          ) : (
            <><p>INSERT A LINK</p><p className="muted">Title, length and formats appear here.</p></>
          )}
        </div>
      </div>

      <FormatSelector name="yt-format" formats={meta?.formats ?? []} value={preset} onChange={setPreset} searchable />
      <AlertSlot error={error} />
      <button className="btn btn-primary wide" type="button" onClick={convert} disabled={!meta}>● Record</button>
      <p className="fineprint">Convert only videos you own or have permission to copy.</p>
    </section>
  );
}
