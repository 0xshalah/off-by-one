import type { Metadata } from "next";
import { EndingDossierView } from "@/components/ending/EndingDossierView";
import { ENDING_COPY } from "@/components/ending/ending.copy";
import { epilogueVoicemail } from "@/server/prompts";

export const metadata: Metadata = {
  title: ENDING_COPY.meta.title,
  description: ENDING_COPY.meta.description,
  robots: { index: false, follow: false },
};

interface EndingPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function EndingPage({ searchParams }: EndingPageProps) {
  const params = await searchParams;
  const raw = params.session ?? params.key;
  const sessionKey = first(raw);

  return (
    <EndingDossierView
      initialSessionKey={sessionKey}
      epilogue={epilogueVoicemail()}
    />
  );
}
