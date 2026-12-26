import { notFound } from "next/navigation";

import { DevKomponen } from "@/dev/DevKomponen";
import { loadDevSamples } from "@/dev/load-dev-samples";

export const metadata = {
  title: "Komponen",
};

export default function DevKomponenPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const samples = loadDevSamples();
  return <DevKomponen samples={samples} />;
}
