import Workbench from "@/components/Workbench";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <>
      <h1 className="tagline">Video &amp; audio converter deck</h1>
      <Workbench maxMb={env.maxUploadMb} />
    </>
  );
}
