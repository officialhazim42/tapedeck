"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { LEGAL, type LegalSlug } from "@/lib/site";

const LegalDialog = dynamic(() => import("./LegalDialog"), { ssr: false });

/** Plain links to real pages; a normal click opens the modal instead. */
export default function LegalLinks() {
  const [open, setOpen] = useState<LegalSlug | null>(null);
  return (
    <nav aria-label="Legal" className="legal-links">
      {(Object.keys(LEGAL) as LegalSlug[]).map((slug) => (
        <Link key={slug} href={`/${slug}`} prefetch={false}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            setOpen(slug);
          }}>
          {LEGAL[slug]}
        </Link>
      ))}
      {open && <LegalDialog slug={open} onClose={() => setOpen(null)} />}
    </nav>
  );
}
