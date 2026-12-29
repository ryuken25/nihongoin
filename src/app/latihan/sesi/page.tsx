import { LoginGate } from "@/components/LoginGate";
import { PracticeSession } from "@/components/PracticeSession";

export default function PracticeSessionPage() {
  return <LoginGate><PracticeSession /></LoginGate>;
}
