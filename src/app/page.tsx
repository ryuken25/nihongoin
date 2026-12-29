import { LoginGate } from "@/components/LoginGate";
import { RootGuest } from "@/components/RootGuest";

export default function HomePage() {
  return <LoginGate><RootGuest /></LoginGate>;
}
