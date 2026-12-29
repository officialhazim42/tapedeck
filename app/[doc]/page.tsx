// Serves /privacy, /terms, /refund, /license and /about.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LegalContent from "@/components/LegalContent";
import { LEGAL, type LegalSlug } from "@/lib/site";

type Props = { params: Promise<{ doc: string }> };
const isSlug = (s: string): s is LegalSlug => Object.hasOwn(LEGAL, s);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { doc } = await params;
  return isSlug(doc) ? { title: LEGAL[doc] } : {};
}

export default async function LegalPage({ params }: Props) {
  const { doc } = await params;
  if (!isSlug(doc)) notFound();
  return (
    <article className="panel">
      <h1 className="engraved">{LEGAL[doc]}</h1>
      <LegalContent slug={doc} />
    </article>
  );
}
