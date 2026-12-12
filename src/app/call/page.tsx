import type { Metadata } from "next";
import CallExperience from "@/components/CallExperience";
import { CHAPTERS, type ChapterNumber } from "@/lib/types";

export const metadata: Metadata = {
  title: "Call 01 | Off by One",
  description:
    "Open the line. A browser voice call or a text-based simulation of the Off by One landline experiment.",
};

interface CallPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function parseChapter(value: string | null): ChapterNumber {
  const parsed = Number.parseInt(value ?? "1", 10);
  return (CHAPTERS as readonly number[]).includes(parsed)
    ? (parsed as ChapterNumber)
    : 1;
}

export default async function CallPage({ searchParams }: CallPageProps) {
  const params = await searchParams;

  return (
    <CallExperience
      initialMode={first(params.mode)}
      initialChapter={parseChapter(first(params.chapter))}
    />
  );
}
