"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CallStageView } from "@/components/call/CallStageView";
import { useCallSession } from "@/components/call/useCallSession";
import { PstnDialInModal } from "@/components/pstn/PstnDialInModal";

interface CallPageClientProps {
  initialSessionKey: string | null;
  initialPstnOpen: boolean;
}

export function CallPageClient({
  initialSessionKey,
  initialPstnOpen,
}: CallPageClientProps) {
  const controller = useCallSession({ initialSessionKey });
  const router = useRouter();
  const [pstnOpen, setPstnOpen] = useState(initialPstnOpen);

  const closePstn = () => {
    setPstnOpen(false);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("mode") === "pstn") {
      url.searchParams.delete("mode");
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  };

  useEffect(() => {
    const openPstn = () => setPstnOpen(true);
    window.addEventListener("obo:open-pstn", openPstn);
    return () => window.removeEventListener("obo:open-pstn", openPstn);
  }, []);

  return (
    <>
      <CallStageView
        {...controller}
        onOpenPstn={() => setPstnOpen(true)}
      />
      <PstnDialInModal
        open={pstnOpen}
        onClose={closePstn}
        onSwitchToBrowser={() => {
          closePstn();
          router.push("/call");
        }}
      />
    </>
  );
}

export default CallPageClient;
