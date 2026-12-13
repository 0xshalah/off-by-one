import type { Metadata } from "next";
import { JudgeDashboardPage } from "@/components/dashboard/JudgeDashboardPage";

export const metadata: Metadata = {
  title: "Off by One | Live Judge Dashboard",
  description:
    "Live judge workspace for Off by One: transcript, SQLite memory graph, trust engine, deterministic gates, latency telemetry, and the projected Call 05 branch.",
  robots: { index: false, follow: false },
};

interface JudgePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function JudgePage({ searchParams }: JudgePageProps) {
  const params = await searchParams;
  const raw = params.session ?? params.key;
  const sessionKey = Array.isArray(raw) ? raw[0] : raw;

  return <JudgeDashboardPage initialSessionKey={sessionKey ?? null} />;
}
