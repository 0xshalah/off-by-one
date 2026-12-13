"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, Copy, X } from "lucide-react";
import { OffByOneLogo } from "@/components/OffByOneLogo";

export type PstnInitialStatus = "provisioned" | "unprovisioned" | null;

export interface PstnDialInModalProps {
  open: boolean;
  onClose: () => void;
  onSwitchToBrowser?: () => void;
  initialStatus?: PstnInitialStatus;
}

type LineStatus = "loading" | "provisioned" | "unprovisioned" | "error";

type LineState =
  | { status: "loading" }
  | { status: "provisioned"; number: string | null; display: string | null }
  | { status: "unprovisioned" }
  | { status: "error" };

const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const STATUS_LABEL: Record<LineStatus, string> = {
  loading: "CHECKING PSTN LINE",
  provisioned: "PSTN NUMBER CONFIGURED",
  unprovisioned: "PSTN LINE NOT PROVISIONED YET",
  error: "PSTN LINE STATUS UNAVAILABLE",
};

const PROTOCOLS = [
  {
    title: "DISCLOSURE PROTOCOL",
    body: "A short operator pre-roll announces the AI voice experience and the live transcript before Mira picks up.",
  },
  {
    title: "CALLER ID ISOLATION",
    body: "PSTN sessions are keyed by E.164 caller ID. Browser calls use a local session key, so concurrent judges never collide.",
  },
  {
    title: "ZERO AUDIO RETENTION",
    body: "Voice streams through Twilio Conversation Relay. No audio recording is written to disk, and transcript text follows a 30-day policy with a manual purge.",
  },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parsePstnPayload(
  payload: unknown,
):
  | { status: "provisioned"; number: string; display: string }
  | { status: "unprovisioned" }
  | null {
  if (!isRecord(payload)) return null;
  if (payload.status === "unprovisioned") return { status: "unprovisioned" };
  if (
    payload.status === "provisioned" &&
    typeof payload.number === "string" &&
    typeof payload.display === "string"
  ) {
    return {
      status: "provisioned",
      number: payload.number,
      display: payload.display,
    };
  }
  return null;
}

function focusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => {
      if (element.hasAttribute("disabled")) return false;
      if (element.getAttribute("aria-hidden") === "true") return false;
      return element.getClientRects().length > 0;
    },
  );
}

function lineStateFromInitialStatus(initialStatus: PstnInitialStatus): LineState {
  if (initialStatus === "provisioned") {
    return { status: "provisioned", number: null, display: null };
  }
  if (initialStatus === "unprovisioned") {
    return { status: "unprovisioned" };
  }
  return { status: "loading" };
}

export function PstnDialInModal({
  open,
  onClose,
  onSwitchToBrowser,
  initialStatus = null,
}: PstnDialInModalProps) {
  const [mounted, setMounted] = useState(false);
  const [line, setLine] = useState<LineState>(() =>
    lineStateFromInitialStatus(initialStatus),
  );
  const [copied, setCopied] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const id = useId();
  const headingId = `${id}-heading`;
  const descriptionId = `${id}-description`;

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    setCopied(false);
    setLine(lineStateFromInitialStatus(initialStatus));

    const controller = new AbortController();

    const load = async () => {
      try {
        const response = await fetch("/api/twilio/pstn", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`PSTN status request failed with ${response.status}`);
        }
        const payload: unknown = await response.json();
        if (controller.signal.aborted) return;
        const parsed = parsePstnPayload(payload);
        if (!parsed) {
          setLine({ status: "error" });
          return;
        }
        if (parsed.status === "provisioned") {
          setLine({
            status: "provisioned",
            number: parsed.number,
            display: parsed.display,
          });
        } else {
          setLine({ status: "unprovisioned" });
        }
      } catch {
        if (!controller.signal.aborted) {
          setLine({ status: "error" });
        }
      }
    };

    void load();

    return () => controller.abort();
  }, [open, initialStatus, reloadToken]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open || !mounted) return;

    const overlay = overlayRef.current;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousBodyOverflow = document.body.style.overflow;
    const inerted: Array<{
      element: HTMLElement;
      hadInert: boolean;
      previousAriaHidden: string | null;
    }> = [];

    document.body.style.overflow = "hidden";

    if (overlay?.parentElement) {
      const skipTags = new Set(["SCRIPT", "STYLE", "LINK", "NOSCRIPT", "TEMPLATE"]);
      for (const sibling of Array.from(overlay.parentElement.children)) {
        if (sibling === overlay) continue;
        if (!(sibling instanceof HTMLElement)) continue;
        if (skipTags.has(sibling.tagName)) continue;
        inerted.push({
          element: sibling,
          hadInert: sibling.hasAttribute("inert"),
          previousAriaHidden: sibling.getAttribute("aria-hidden"),
        });
        sibling.setAttribute("inert", "");
        sibling.setAttribute("aria-hidden", "true");
      }
    }

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = panelRef.current ?? overlay;
      if (!dialog) return;

      const focusable = focusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = active !== null && dialog.contains(active);

      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      for (const entry of inerted) {
        if (!entry.hadInert) entry.element.removeAttribute("inert");
        if (entry.previousAriaHidden === null) {
          entry.element.removeAttribute("aria-hidden");
        } else {
          entry.element.setAttribute("aria-hidden", entry.previousAriaHidden);
        }
      }
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [open, mounted]);

  if (!mounted || !open) return null;

  const number =
    line.status === "provisioned" && line.number && E164_PATTERN.test(line.number)
      ? line.number
      : null;
  const display = line.status === "provisioned" ? line.display : null;
  const provisioned = line.status === "provisioned";
  const unprovisioned = line.status === "unprovisioned";

  const handleCopy = async () => {
    if (!number) return;
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const handleSwitchToBrowser = () => {
    if (onSwitchToBrowser) {
      onSwitchToBrowser();
    } else {
      onClose();
    }
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const statusClass =
    line.status === "error"
      ? "border-obo-terracotta/70 bg-obo-surface-ending text-obo-terracotta-soft"
      : line.status === "provisioned"
        ? "border-obo-terracotta/70 bg-obo-surface-ending text-obo-paper"
        : "border-obo-hairline-strong bg-obo-surface-6 text-obo-slate-light";

  const browserButtonClass = unprovisioned
    ? "border-obo-terracotta bg-obo-terracotta-aa text-obo-paper hover:border-obo-paper"
    : "border-obo-hairline-strong bg-obo-surface-6 text-obo-paper hover:border-obo-terracotta hover:text-obo-terracotta-soft";

  const isolationCopy = provisioned
    ? "Inbound PSTN calls are isolated by the caller E.164 caller ID, so concurrent callers never share a session. No keypad entry is used, and DTMF detection is off."
    : "When a number is configured, inbound PSTN calls are isolated by E.164 caller ID with zero keypad entry. DTMF detection stays off.";

  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-obo-surface-deep/[0.88] p-4 sm:items-center"
      onClick={handleBackdropClick}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-describedby={descriptionId}
        aria-busy={line.status === "loading"}
        tabIndex={-1}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-[960px] overflow-y-auto border border-obo-hairline border-t-2 border-t-obo-terracotta bg-obo-surface-2 text-obo-paper focus:outline-none"
      >
        {/* TOP BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-obo-hairline bg-obo-surface-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <OffByOneLogo
              variant="icon"
              theme="dark"
              size={18}
              interactive={false}
            />
            <span className="min-w-0 font-mono text-[10px] uppercase leading-[1.5] tracking-[0.12em] text-obo-slate-light">
              OFF BY ONE / PSTN DIAL-IN
            </span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className={`inline-flex min-h-[28px] min-w-0 items-center border px-2 py-1 font-mono text-[9px] uppercase leading-[1.4] tracking-[0.08em] ${statusClass}`}
            >
              {STATUS_LABEL[line.status]}
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close PSTN dial-in dialog"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border border-obo-hairline-strong bg-obo-surface-6 px-3 font-mono text-[11px] text-obo-paper transition-colors hover:border-obo-terracotta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* HERO */}
        <div className="border-b border-obo-hairline px-4 py-6 sm:px-8 sm:py-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-obo-slate-muted">
            01 / TELEPHONY ACCESS / PSTN DIAL-IN
          </p>
          <h2
            id={headingId}
            className="mt-3 font-serif text-[32px] font-normal leading-[1.04] sm:text-4xl lg:text-5xl"
          >
            <span className="block text-obo-paper">Call via landline.</span>
            <span className="block italic text-obo-terracotta">
              Dial directly from your phone.
            </span>
          </h2>
          <p
            id={descriptionId}
            className="mt-3 max-w-[640px] font-display text-sm leading-[1.6] text-obo-slate-light"
          >
            {provisioned
              ? "A PSTN number is configured for this deployment. Live line verification is still pending. No app, no signup, no DTMF menus, and no login required."
              : "PSTN dial-in needs a provisioned inbound number for this deployment. Browser calling is available now and needs no phone line."}
          </p>
        </div>

        {/* THREE COLUMNS */}
        <div className="grid grid-cols-1 divide-y divide-obo-hairline lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {/* COLUMN 1: DIRECT DIAL-IN */}
          <div className="flex min-w-0 flex-col p-5 sm:p-7">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-obo-paper">
              01 / DIRECT DIAL-IN
            </div>

            {line.status === "provisioned" && number ? (
              <>
                <div className="mt-4 border border-obo-terracotta/75 bg-obo-surface-5 p-4 sm:p-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-obo-slate-muted">
                    DEDICATED PSTN NUMBER
                  </div>
                  <a
                    href={`tel:${number}`}
                    className="mt-2 block min-w-0 break-words font-mono text-xl font-semibold leading-[1.25] tracking-tight text-obo-paper underline decoration-obo-terracotta decoration-2 underline-offset-4 transition-colors hover:text-obo-terracotta-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-obo-terracotta sm:text-2xl"
                  >
                    {display ?? number}
                  </a>
                  {display && display !== number ? (
                    <p className="mt-1.5 break-words font-mono text-[11px] text-obo-slate-light">
                      E.164: {number}
                    </p>
                  ) : null}
                  <p className="mt-2 font-display text-xs leading-[1.5] text-obo-slate-muted">
                    United States and international calls depend on your carrier
                    and the configured Twilio gateway.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-obo-hairline-strong bg-obo-surface-6 px-3 font-mono text-xs text-obo-paper transition-colors hover:border-obo-terracotta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta"
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-obo-terracotta-soft"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Copied E.164 number</span>
                    </>
                  ) : (
                    <>
                      <Copy
                        className="h-3.5 w-3.5 text-obo-slate-light"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Copy E.164 number</span>
                    </>
                  )}
                </button>

                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 min-h-[1.25rem] break-words font-mono text-[11px] text-obo-terracotta-soft"
                >
                  {copied ? `${number} copied to clipboard.` : ""}
                </p>
              </>
            ) : line.status === "provisioned" ? (
              <p className="mt-4 border border-obo-hairline bg-obo-surface-4 p-4 font-mono text-xs leading-[1.6] text-obo-slate-light">
                The PSTN number is configured. Retrieving its E.164 value.
              </p>
            ) : line.status === "unprovisioned" ? (
              <div className="mt-4 border border-obo-hairline bg-obo-surface-4 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-obo-slate-muted">
                  DEDICATED PSTN NUMBER
                </div>
                <p className="mt-2 font-display text-sm leading-[1.6] text-obo-slate-light">
                  No inbound PSTN number is connected to this deployment. Nothing
                  is hidden here: when a line is provisioned, its E.164 number
                  appears in this panel.
                </p>
              </div>
            ) : line.status === "error" ? (
              <div className="mt-4 border border-obo-terracotta/70 bg-obo-surface-ending p-4">
                <p className="font-display text-sm leading-[1.6] text-obo-paper">
                  The PSTN line status could not be loaded. This panel does not
                  guess whether a line exists.
                </p>
                <button
                  type="button"
                  onClick={() => setReloadToken((token) => token + 1)}
                  className="mt-3 inline-flex min-h-[44px] items-center justify-center border border-obo-terracotta bg-transparent px-4 font-mono text-xs text-obo-terracotta-soft transition-colors hover:bg-obo-surface-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta"
                >
                  Retry status
                </button>
              </div>
            ) : (
              <p className="mt-4 border border-obo-hairline bg-obo-surface-4 p-4 font-mono text-xs leading-[1.6] text-obo-slate-light">
                Checking the PSTN line status.
              </p>
            )}

            <div className="mt-auto pt-5 font-mono text-[10px] uppercase leading-[1.5] tracking-[0.1em] text-obo-slate-muted">
              {provisioned
                ? "NUMBER CONFIGURED / PUBLIC VALUE"
                : "NO FALLBACK NUMBER / NO SIMULATED GATEWAY STATUS"}
            </div>
          </div>

          {/* COLUMN 2: SESSION ISOLATION */}
          <div className="flex min-w-0 flex-col p-5 sm:p-7">
            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-obo-paper">
                02 / E.164 SESSION ISOLATION
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-obo-slate-muted">
                ZERO DTMF MENUS / AUTOMATIC CALLER ID KEY
              </div>

              <div className="mt-4 border border-obo-hairline bg-obo-surface-4 p-4 font-mono text-xs">
                <div className="text-obo-paper">ISOLATION KEY: E.164 CALLER ID</div>
                <p className="mt-2 font-display text-xs leading-[1.6] text-obo-slate-light">
                  {isolationCopy}
                </p>
                <div className="mt-3 border-t border-obo-hairline pt-2.5 text-[11px] leading-[1.6] text-obo-slate-muted">
                  BROWSER SESSION: a local key created in{" "}
                  <code className="break-words text-obo-paper">/call</code>
                </div>
              </div>

              <ol className="mt-5 space-y-2.5 font-mono text-xs leading-[1.6] text-obo-text-link">
                <li>
                  1.{" "}
                  {number
                    ? "Dial the E.164 number shown in column 01 from any mobile or landline."
                    : "Provision an inbound number for this deployment, then dial it from any phone."}
                </li>
                <li>2. Listen to the short operator pre-roll.</li>
                <li>3. Wait for the ringback; once the line is live, Mira answers in character.</li>
                <li>
                  4. Your E.164 caller ID keeps concurrent calls isolated without
                  any keypad entry.
                </li>
              </ol>
            </div>

            <p className="mt-5 border-l-2 border-obo-terracotta pl-3 font-mono text-[10px] uppercase leading-[1.6] tracking-[0.08em] text-obo-terracotta-soft">
              Open{" "}
              <a
                href="/judge"
                className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta"
              >
                /judge
              </a>{" "}
              with the session key to watch the graph.
            </p>
          </div>

          {/* COLUMN 3: INTEGRITY AND PROTOCOL */}
          <div className="flex min-w-0 flex-col p-5 sm:p-7">
            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-obo-paper">
                03 / INTEGRITY &amp; CALL PROTOCOL
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-obo-slate-muted">
                PRIVACY &amp; EVALUATION RULES
              </div>

              <div className="mt-4 space-y-3">
                {PROTOCOLS.map((protocol) => (
                  <div
                    key={protocol.title}
                    className="border border-obo-hairline bg-obo-surface-4 p-3.5"
                  >
                    <div className="font-mono text-[10.5px] font-semibold uppercase leading-[1.5] tracking-[0.08em] text-obo-paper">
                      {protocol.title}
                    </div>
                    <p className="mt-1.5 font-display text-xs leading-[1.55] text-obo-slate-light">
                      {protocol.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-auto pt-5 font-mono text-[10px] uppercase leading-[1.5] tracking-[0.1em] text-obo-terracotta-soft">
              DTMF DETECTION: FALSE / VOICE-ONLY MECHANIC
            </div>
          </div>
        </div>

        {/* ACTIONS AND TRANSPARENCY */}
        <div className="flex flex-col gap-3 border-t border-obo-hairline bg-obo-surface-1 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <button
            type="button"
            onClick={handleSwitchToBrowser}
            className={`inline-flex min-h-[44px] w-full items-center justify-center border px-4 font-mono text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta sm:w-auto ${browserButtonClass}`}
          >
            Use the browser instead
          </button>

          <p className="min-w-0 break-words font-mono text-[9.5px] uppercase leading-[1.6] tracking-[0.08em] text-obo-slate-muted sm:text-right">
            AI VOICE EXPERIENCE | TEXT TRANSCRIPT ONLY | NO AUDIO STORED |
            30-DAY TEXT POLICY
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-obo-hairline bg-obo-surface-1 px-4 py-2.5 font-mono text-[9px] uppercase leading-[1.6] tracking-[0.08em] text-obo-slate-muted sm:px-6">
          <span className="break-words">
            {provisioned
              ? "GATEWAY: PCMU G.711 / TWILIO CONVERSATION RELAY"
              : unprovisioned
                ? "NO GATEWAY CONNECTED / NO LIVE LINE"
                : "GATEWAY STATUS PENDING"}
          </span>
          <span className="break-words">SHORT OPERATOR PRE-ROLL / NO LOGIN</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default PstnDialInModal;
