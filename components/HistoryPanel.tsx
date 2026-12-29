"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { api, ClientError } from "@/lib/client";
import type { HistoryPage, Job } from "@/lib/types";
import AlertSlot from "./AlertSlot";
import EmptyDeck from "./EmptyDeck";
import HistorySkeleton from "./HistorySkeleton";

const HistoryItem = dynamic(() => import("./HistoryItem"), { loading: () => <li className="tape skeleton" /> });
const PAGE_SIZE = 5;

export default function HistoryPanel({ optimistic, live, version }: {
  optimistic: Job[];
  live: Record<string, Job>;
  version: number;
}) {
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [data, setData] = useState<(HistoryPage & { q: string }) | null>(null);
  const [error, setError] = useState<ClientError | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const d = await api<HistoryPage>(`/api/history?${new URLSearchParams({ q, page: String(page), pageSize: String(PAGE_SIZE) })}`, { signal });
      if (signal?.aborted) return;
      if (!d.items.length && page > 1) return setPage(1);
      setData({ ...d, q });
      setError(null);
    } catch (e) {
      if (!signal?.aborted) setError(e as ClientError);
    }
  }, [q, page]);

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load, version]);

  async function clear() {
    if (!window.confirm("Erase finished conversions and their files?")) return;
    try {
      await api("/api/history", { method: "DELETE" });
      setPage(1);
      await load();
    } catch (e) {
      setError(e as ClientError);
    }
  }

  const pendingShown = page === 1 && !q ? optimistic : [];
  const ids = new Set(pendingShown.map((j) => j.id));
  const items = [...pendingShown, ...(data?.items ?? []).filter((j) => !ids.has(j.id)).map((j) => live[j.id] ?? j)].slice(0, PAGE_SIZE);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <div className="history-tools">
        <input className="slot-input" type="search" maxLength={100} placeholder="Search your tapes…" aria-label="Search history"
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <button className="btn small" type="button" onClick={clear} disabled={!data?.total}>Erase all</button>
      </div>
      <AlertSlot error={error} />
      <div className="history-body">
        {!data && !items.length ? (error ? <EmptyDeck title="History unavailable" hint="Reload to try again." /> : <HistorySkeleton />)
          : items.length ? <ul className="tapes">{items.map((j) => <HistoryItem key={j.id} job={j} />)}</ul>
          : data?.q ? <EmptyDeck title="No search results" hint={`Nothing on the shelf matches “${data.q}”.`} />
          : <EmptyDeck title="No conversions yet" hint="Your recorded tapes will appear here." />}
      </div>
      <nav className="pager" aria-label="History pages">
        <button className="btn small" type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>◀◀ Prev</button>
        <span className="screen counter">{String(page).padStart(2, "0")} / {String(pages).padStart(2, "0")}</span>
        <button className="btn small" type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next ▶▶</button>
      </nav>
    </>
  );
}
