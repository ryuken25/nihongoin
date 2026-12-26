import { MockSession } from "@/components/MockSession";

export default function MockSessionPage() {
  return <MockSession simulationAvailable={process.env.NODE_ENV !== "production"} />;
}
