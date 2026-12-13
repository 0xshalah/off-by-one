import type { Metadata } from "next";
import { SwitchboardLanding } from "@/components/landing/switchboard/SwitchboardLanding";

export const metadata: Metadata = {
  title: "Off by One | Switchboard",
  description:
    "A serialized real-time voice fiction experience. Mira Halvorsen misdials one digit, then calls back on purpose. Five calls, one memory graph, and three deterministic endings.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SwitchboardLabPage() {
  return <SwitchboardLanding lab />;
}
