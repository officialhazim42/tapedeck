import type { Preset } from "./presets";

export type JobStatus = "queued" | "processing" | "done" | "failed";

export type Job = {
  id: string;
  source: "youtube" | "upload";
  title: string;
  thumbnail: string | null;
  status: JobStatus;
  progress: number;
  error: string | null;
  downloadable: boolean;
  createdAt: number;
  preset: Pick<Preset, "id" | "label" | "kind" | "ext">;
};

export type Metadata = {
  videoId: string;
  url: string;
  title: string;
  duration: number;
  thumbnail: string;
  formats: Preset[];
  demo: boolean;
};

export type HistoryPage = { items: Job[]; total: number; page: number; pageSize: number };
