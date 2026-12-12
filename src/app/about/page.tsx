import type { Metadata } from "next";
import landing from "@/content/offbyone-landing.en.json";
import LandingPageShell from "@/components/LandingPageShell";

export const metadata: Metadata = {
  title: landing.meta.pageTitle,
  description: landing.meta.pageDescription,
};

export default function AboutPage() {
  return <LandingPageShell />;
}
