"use client";

import { useEffect, useRef, useState } from "react";

interface CopyCodeButtonProps {
  code: string;
  blockName: string;
}

type CopyState = "idle" | "copied" | "failed";

const COPIED_RESET_MS = 2000;
const FAILED_RESET_MS = 4000;

function hasAsyncClipboard(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard !== "undefined" &&
    typeof navigator.clipboard.writeText === "function"
  );
}

/**
 * Legacy path for browsers or contexts without the async Clipboard API.
 * Returns the real result of execCommand, so a failed copy never reports success.
 */
function copyWithHiddenTextarea(text: string): boolean {
  if (typeof document === "undefined") return false;

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.tabIndex = -1;
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";

  const selection = document.getSelection();
  const previousRange =
    selection !== null && selection.rangeCount > 0
      ? selection.getRangeAt(0)
      : null;
  const activeElement =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  document.body.appendChild(textarea);

  try {
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
    if (selection !== null && previousRange !== null) {
      selection.removeAllRanges();
      selection.addRange(previousRange);
    }
    if (activeElement !== null && activeElement.isConnected) {
      activeElement.focus();
    }
  }
}

export function CopyCodeButton({ code, blockName }: CopyCodeButtonProps) {
  const [state, setState] = useState<CopyState>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    let copied = false;

    if (hasAsyncClipboard()) {
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch {
        copied = false;
      }
    } else {
      copied = copyWithHiddenTextarea(code);
    }

    setState(copied ? "copied" : "failed");

    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(
      () => {
        setState("idle");
        timerRef.current = null;
      },
      copied ? COPIED_RESET_MS : FAILED_RESET_MS,
    );
  };

  const announcement =
    state === "copied"
      ? `${blockName} code copied to clipboard.`
      : state === "failed"
        ? `Copy failed for ${blockName} code. Select the code and copy it manually.`
        : "";

  const visibleLabel =
    state === "copied"
      ? "Copied"
      : state === "failed"
        ? "Copy failed"
        : "Copy";

  const accessibleName =
    state === "copied"
      ? `Copied ${blockName} code to clipboard`
      : state === "failed"
        ? `Copy failed for ${blockName} code`
        : `Copy code from ${blockName}`;

  const tone =
    state === "failed"
      ? "border-obo-terracotta-aa bg-obo-surface-danger text-obo-terracotta-soft"
      : state === "copied"
        ? "border-obo-terracotta bg-obo-surface-2 text-obo-terracotta-soft"
        : "border-obo-hairline-strong bg-obo-panel text-obo-paper hover:border-obo-terracotta hover:text-obo-terracotta-soft";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        aria-label={accessibleName}
        className={`inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center border px-2.5 py-1.5 font-mono text-[9px] uppercase leading-none tracking-[0.1em] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta ${tone}`}
      >
        {visibleLabel}
      </button>
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </span>
    </>
  );
}

export default CopyCodeButton;
