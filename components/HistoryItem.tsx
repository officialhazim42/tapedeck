import Image from "next/image";
import type { Job } from "@/lib/types";

const STATUS = { queued: "CUED", processing: "REC", done: "READY", failed: "FAILED" } as const;
const LED = { queued: "led-amber", processing: "led-red blink", done: "led-green", failed: "led-red" } as const;

export default function HistoryItem({ job }: { job: Job }) {
  const active = job.status === "queued" || job.status === "processing";
  return (
    <li className="tape">
      <Image className="tape-art" src={job.thumbnail ?? "/assets/cassette.webp"} alt="" width={96} height={54} sizes="96px" loading="lazy" />
      <div className="tape-info">
        <p className="title" title={job.title}>{job.title}</p>
        <p className="muted">{job.preset.label} · {job.source === "youtube" ? "YouTube" : "Upload"}</p>
        <div className="bar" aria-hidden><i style={{ width: `${active ? job.progress : job.status === "done" ? 100 : 0}%` }} /></div>
        {job.error && <p className="error-text" title={job.error}>{job.error}</p>}
      </div>
      <div className="tape-state">
        <span className="chip"><span className={`led ${LED[job.status]}`} aria-hidden />{STATUS[job.status]}{active ? ` ${job.progress}%` : ""}</span>
        {job.status === "done" && (job.downloadable
          ? <a className="btn small" href={`/api/download/${job.id}`} download aria-label={`Download ${job.title}`}>Eject ⤓</a>
          : <span className="muted">Expired</span>)}
      </div>
    </li>
  );
}
