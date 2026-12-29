"use client";
import { LEGAL, type LegalSlug } from "@/lib/site";
import LegalContent from "./LegalContent";
import Modal from "./Modal";

export default function LegalDialog({ slug, onClose }: { slug: LegalSlug; onClose: () => void }) {
  return <Modal title={LEGAL[slug]} onClose={onClose}><LegalContent slug={slug} /></Modal>;
}
