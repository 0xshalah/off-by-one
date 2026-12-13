import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import landing from "@/content/offbyone-landing.en.json";
import { SwitchboardLanding } from "@/components/landing/switchboard/SwitchboardLanding";

export const metadata: Metadata = {
  title: landing.meta.pageTitle,
  description: landing.meta.pageDescription,
  alternates: { canonical: "/" },
};

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const judge = params.judge;
  const judgeMode = Array.isArray(judge) ? judge.includes("1") : judge === "1";

  if (judgeMode) {
    const session = params.session ?? params.key;
    const value = Array.isArray(session) ? session[0] : session;
    permanentRedirect(value ? `/judge?session=${encodeURIComponent(value)}` : "/judge");
  }

  return <SwitchboardLanding />;
}
