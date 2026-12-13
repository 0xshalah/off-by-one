import type { Metadata } from "next";
import { CallPageClient } from "@/components/call/CallPageClient";

export const metadata: Metadata = {
  title: "Off by One | Call",
  description:
    "Pick up the kitchen landline and talk to Mira Halvorsen. Live transcript, voice or text simulation, and one persistent memory graph.",
  robots: { index: false, follow: false },
};

interface CallPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function CallPage({ searchParams }: CallPageProps) {
  const params = await searchParams;
  const sessionKey = first(params.session) ?? first(params.key);
  const mode = first(params.mode);

  return (
    <CallPageClient
      initialSessionKey={sessionKey}
      initialPstnOpen={mode === "pstn"}
    />
  );
}
