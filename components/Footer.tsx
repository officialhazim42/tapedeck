import { SITE } from "@/lib/site";
import LegalLinks from "./LegalLinks";

export default function Footer() {
  return (
    <footer className="panel leather">
      <LegalLinks />
      <p>
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
        {" · "}
        <a href={SITE.portfolio} target="_blank" rel="noopener noreferrer">haxim.vercel.app ↗</a>
      </p>
      <p className="fineprint">100% free · No trackers · Not affiliated with YouTube or Google</p>
    </footer>
  );
}
