import { LoginPage } from "@/components/LoginPage";
import { safeInternalPath } from "@/server/http";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const query = await searchParams;
  return <LoginPage next={safeInternalPath(query.next)} oauthError={query.error === "google" || query.error === "batal" ? query.error : null} />;
}
