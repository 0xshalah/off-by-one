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
        onClose={() => setPstnOpen(false)}
        onSwitchToBrowser={() => {
          setPstnOpen(false);
          router.push("/call");
        }}
      />
    </>
  );
}

export default CallPageClient;
