"use client";

import { useEffect, useState } from "react";
import { PstnDialInModal } from "./PstnDialInModal";

export interface PstnLauncherProps {
  label?: string;
  className?: string;
  variant?: "button" | "link";
}

/**
 * Small client wrapper that owns the PSTN modal. Any surface can render this
 * launcher, and /call can open the same modal by dispatching the window event
 * "obo:open-pstn" instead of duplicating the modal state.
 */
export function PstnLauncher({
  label = "Call by phone",
  className = "",
  variant = "button",
}: PstnLauncherProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("obo:open-pstn", handleOpen);
    return () => window.removeEventListener("obo:open-pstn", handleOpen);
  }, []);

  const variantClass =
    variant === "link"
      ? "inline-flex min-h-[44px] items-center font-mono text-[11px] uppercase tracking-[0.1em] text-obo-text-link underline decoration-obo-terracotta decoration-2 underline-offset-4 transition-colors hover:text-obo-paper"
      : "inline-flex min-h-[44px] items-center justify-center border border-obo-hairline-strong bg-obo-surface-6 px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-obo-paper transition-colors hover:border-obo-terracotta hover:text-obo-terracotta-soft";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-pstn-launcher={variant}
        className={`${variantClass} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta ${className}`.trim()}
      >
        {label}
      </button>

      <PstnDialInModal
        open={open}
        onClose={() => setOpen(false)}
        onSwitchToBrowser={() => {
          window.location.assign("/call");
        }}
      />
    </>
  );
}

export default PstnLauncher;
