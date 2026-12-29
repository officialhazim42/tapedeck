export type Preset = {
  id: string;
  label: string;
  kind: "video" | "audio";
  ext: "mp4" | "webm" | "mp3" | "m4a" | "wav";
  height: number | null;
  bitrate: number | null;
};

const v = (ext: "mp4" | "webm", height: number): Preset => ({
  id: `${ext}-${height}`,
  label: `${ext.toUpperCase()} ${height}p`,
  kind: "video",
  ext,
  height,
  bitrate: null,
});
const a = (ext: "mp3" | "m4a" | "wav", bitrate: number | null): Preset => ({
  id: bitrate ? `${ext}-${bitrate}` : ext,
  label: bitrate ? `${ext.toUpperCase()} ${bitrate} kbps` : "WAV lossless",
  kind: "audio",
  ext,
  height: null,
  bitrate,
});

export const PRESETS: Preset[] = [
  v("mp4", 1080), v("mp4", 720), v("mp4", 480), v("mp4", 360),
  v("webm", 1080), v("webm", 720),
  a("mp3", 320), a("mp3", 192), a("m4a", 192), a("wav", null),
];

export const AUDIO_PRESETS = PRESETS.filter((p) => p.kind === "audio");
export const findPreset = (id: string) => PRESETS.find((p) => p.id === id);
