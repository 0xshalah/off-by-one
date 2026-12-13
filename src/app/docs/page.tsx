import type { Metadata } from "next";
import { SystemDocsView } from "@/components/docs/SystemDocsView";

export const metadata: Metadata = {
  title: "Off by One | System Architecture",
  description:
    "A code-grounded system architecture page for Off by One: routes, TwiML handoff, six SQLite WAL tables, provider failover, a 7,200-character context cap, and the current retention policy.",
  alternates: { canonical: "/docs" },
};

export const dynamic = "force-static";

export default function DocsPage() {
  return <SystemDocsView />;
}
