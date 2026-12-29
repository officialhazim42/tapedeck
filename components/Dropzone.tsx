"use client";
import { useRef, useState, type DragEvent } from "react";
import { ClientError, uploadFile } from "@/lib/client";
import { AUDIO_PRESETS } from "@/lib/presets";
import AlertSlot from "./AlertSlot";
import FormatSelector from "./FormatSelector";
import type { StartJob } from "./Workbench";

export default function Dropzone({ start, maxMb }: { start: StartJob; maxMb: number }) {
  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState("mp3-192");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientError | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function pick(f?: File | null) {
    setError(null);
    if (!f) return;
    if (!/\.(mp4|mkv|mov|webm)$/i.test(f.name)) return setError(new ClientError("Use an MP4, MKV, MOV or WebM file."));
    if (f.size > maxMb * 1024 * 1024) return setError(new ClientError(`Files are limited to ${maxMb} MB.`));
    setFile(f);
  }

  function drop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    pick(e.dataTransfer.files[0]);
  }

  async function convert() {
    if (!file) return;
    setBusy(true);
    setError(null);
    const f = AUDIO_PRESETS.find((p) => p.id === preset)!;
    const query = new URLSearchParams({ name: file.name.slice(-200), presetId: preset });
    try {
      await start(
        { source: "upload", title: file.name, thumbnail: null, preset: f },
        (onProgress) => uploadFile(`/api/convert?${query}`, file, onProgress),
      );
      setFile(null);
      if (input.current) input.current.value = "";
    } catch (e) {
      setError(e as ClientError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel leather" aria-labelledby="up-h">
      <h2 id="up-h" className="engraved"><span className="led led-amber" aria-hidden /> Cassette bay · your file</h2>
      <button
        type="button" className={`slot ${over ? "over" : ""}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        <span className="slot-mouth" aria-hidden />
        <span className="slot-name">{file ? file.name : "Drop a video here"}</span>
        <span className="slot-hint">
          {file ? `${(file.size / 1048576).toFixed(1)} MB · click to change` : `or press to browse · MP4 MKV MOV WebM · ${maxMb} MB max`}
        </span>
      </button>
      <input ref={input} type="file" hidden accept=".mp4,.mkv,.mov,.webm,video/*" onChange={(e) => pick(e.target.files?.[0])} />
      <FormatSelector name="up-format" formats={AUDIO_PRESETS} value={preset} onChange={setPreset} />
      <AlertSlot error={error} />
      <button className="btn btn-primary wide" type="button" onClick={convert} disabled={!file || busy}>
        {busy ? "Loading tape…" : "● Extract audio"}
      </button>
      <p className="fineprint">The uploaded video is deleted as soon as conversion finishes.</p>
    </section>
  );
}
