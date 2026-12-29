"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { api, session } from "@/lib/client";
import type { Job } from "@/lib/types";
import Dropzone from "./Dropzone";
import HistorySkeleton from "./HistorySkeleton";
import VUMeter from "./VUMeter";
import YoutubeDeck from "./YoutubeDeck";

const HistoryPanel = dynamic(() => import("./HistoryPanel"), { ssr: false, loading: () => <div className="history-placeholder"><HistorySkeleton /></div> });

export type StartJob = (
  draft: Pick<Job, "source" | "title" | "thumbnail" | "preset">,
  send: (onUpload: (p: number) => void) => Promise<unknown>,
) => Promise<void>;

const isActive = (j: Job) => j.status === "queued" || j.status === "processing";

export default function Workbench({ maxMb }: { maxMb: number }) {
  const [pending, setPending] = useState<Job[]>([]);
  const [live, setLive] = useState<Record<string, Job>>({});
  const [version, setVersion] = useState(0);
  const [announce, setAnnounce] = useState("");

  useEffect(() => { void session().catch(() => {}); }, []);

  // Optimistic UI: show the card first, replace it on acknowledgement, remove it on error.
  const start = useCallback<StartJob>(async (draft, send) => {
    const tempId = `temp-${crypto.randomUUID()}`;
    const card: Job = { ...draft, id: tempId, status: "queued", progress: 0, error: null, downloadable: false, createdAt: Date.now() };
    setPending((p) => [card, ...p]);
    setAnnounce("Conversion queued.");
    try {
      const { job } = (await send((progress) =>
        setPending((p) => p.map((j) => (j.id === tempId ? { ...j, progress } : j))))) as { job: Job };
      setPending((p) => p.map((j) => (j.id === tempId ? job : j)));
      setLive((l) => ({ ...l, [job.id]: job }));
      setVersion((v) => v + 1);
    } catch (e) {
      setPending((p) => p.filter((j) => j.id !== tempId)); // rollback
      setAnnounce("Conversion could not start.");
      throw e;
    }
  }, []);

  const watching = Object.values(live).filter(isActive).map((j) => j.id).slice(0, 10).join(",");

  useEffect(() => {
    if (!watching) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let delay = 1500;
      try {
        const { jobs } = await api<{ jobs: Job[] }>(`/api/convert?ids=${watching}`);
        if (stop) return;
        setLive((l) => ({ ...l, ...Object.fromEntries(jobs.map((j) => [j.id, j])) }));
        setPending((p) => p.map((j) => jobs.find((x) => x.id === j.id) ?? j));
        const finished = jobs.filter((j) => !isActive(j));
        if (finished.length) {
          setVersion((v) => v + 1);
          setAnnounce(finished.some((j) => j.status === "failed") ? "A conversion failed." : "Conversion ready to download.");
        }
      } catch (e) {
        delay = ((e as { retryAfter?: number }).retryAfter ?? 5) * 1000;
      }
      if (!stop) timer = setTimeout(poll, delay);
    };
    timer = setTimeout(poll, 700);
    return () => { stop = true; clearTimeout(timer); };
  }, [watching]);

  const current = pending.find(isActive) ?? pending[0];
  // Finished cards leave the optimistic list once the server history owns them.
  useEffect(() => {
    if (pending.some((j) => !j.id.startsWith("temp-") && !isActive(j))) {
      const t = setTimeout(() => setPending((p) => p.filter((j) => isActive(j))), 1500);
      return () => clearTimeout(t);
    }
  }, [pending]);

  const last = Object.values(live).sort((a, b) => b.createdAt - a.createdAt)[0];
  const shown = current ?? last;

  return (
    <>
      <div className="console panel">
        <VUMeter value={shown?.progress ?? 0} label={shown ? `${shown.status} · ${shown.preset.label}` : "standby"} />
      </div>
      <div className="decks">
        <YoutubeDeck start={start} />
        <Dropzone start={start} maxMb={maxMb} />
      </div>
      <section className="panel" id="history" aria-labelledby="hist-h">
        <h2 id="hist-h" className="engraved">Tape shelf · conversion history</h2>
        <HistoryPanel optimistic={pending} live={live} version={version} />
      </section>
      <p className="sr-only" role="status">{announce}</p>
    </>
  );
}
