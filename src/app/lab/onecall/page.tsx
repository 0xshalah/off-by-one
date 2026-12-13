import type { Metadata } from "next";
import OneCallPoster from "@/components/lab/onecall/OneCallPoster";

export const metadata: Metadata = {
  title: "Off by One | One Call",
  description:
    "A single-screen poster for Off by One: an off-by-one misdial, five real-time voice calls, an interactive trust dial, and three endings shaped by what you share.",
  robots: { index: false, follow: false },
};

export default function OneCallPage() {
  return <OneCallPoster />;
}
