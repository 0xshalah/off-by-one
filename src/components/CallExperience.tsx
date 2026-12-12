"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { Call, Device } from "@twilio/voice-sdk";
import { ArrowLeft, Mic, Phone, Radio, Send } from "lucide-react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import {
  CHAPTER_TITLES,
  type ChapterNumber,
  type EndingResult,
  type TurnRole,
} from "@/lib/types";

const SESSION_STORAGE_KEY = "obo.sessionKey";

interface TranscriptLine {
  role: TurnRole;
  text: string;
}

interface SessionMeta {
  chapter: ChapterNumber;
  trust: number;
  nodes: number;
}

interface SimulateTurnResponse {
  reply: string;
  session: {
    chapter: ChapterNumber;
    trust: number;
  };
  nodes: unknown[];
  gates: unknown[];
  ending: EndingResult | null;
}

interface SpeechRecognitionResultLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function ensureSessionKey(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.startsWith("client:web_")) {
      return existing;
    }
    const uuid =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
    const next = `client:web_${uuid}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return `client:web_${Date.now().toString(16)}`;
  }
}

interface CallExperienceProps {
  initialMode?: string | null;
  initialChapter?: ChapterNumber;
}

export default function CallExperience({
  initialMode = null,
  initialChapter = 1,
}: CallExperienceProps) {
  const modeParam = initialMode;

  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [transport, setTransport] = useState<"booting" | "voice" | "simulation">(
    "booting",
  );
  const [status, setStatus] = useState("Opening the line.");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [incomingCall, setIncomingCall] = useState<Call | null>(null);
  const [callActive, setCallActive] = useState(false);

  const [chapter, setChapter] = useState<ChapterNumber>(initialChapter);
  const [trust, setTrust] = useState(10);
  const [nodes, setNodes] = useState(0);
  const [ending, setEnding] = useState<EndingResult | null>(null);

  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);

  const deviceRef = useRef<Device | null>(null);
  const activeCallRef = useRef<Call | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const key = ensureSessionKey();
    setSessionKey(key);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const key =
        window.localStorage.getItem(SESSION_STORAGE_KEY) ?? ensureSessionKey();
      const identity = key.replace(/^client:/, "");

      try {
        const response = await fetch(
          `/api/twilio/token?identity=${encodeURIComponent(identity)}`,
          { cache: "no-store" },
        );

        if (!response.ok) {
          if (!cancelled) {
            setTransport("simulation");
            setStatus(
              response.status === 501
                ? "Twilio is not configured. The simulation line is active."
                : `Voice token unavailable (${response.status}). The simulation line is active.`,
            );
          }
          return;
        }

        const payload = (await response.json()) as { token?: string };
        if (!payload.token) {
          throw new Error("Token response did not include a token.");
        }

        const { Device: VoiceDevice } = await import("@twilio/voice-sdk");
        if (cancelled) {
          return;
        }

        const device = new VoiceDevice(payload.token, { logLevel: 1 });
        deviceRef.current = device;

        device.on("registered", () => {
          if (!cancelled) {
            setStatus("Voice leg registered. Waiting for Mira to call.");
          }
        });
        device.on("incoming", (call) => {
          if (cancelled) {
            return;
          }
          setIncomingCall(call);
          setStatus("Incoming call from Mira. Pick up to answer.");
        });
        device.on("connect", (call) => {
          if (cancelled) {
            return;
          }
          activeCallRef.current = call;
          setCallActive(true);
          setIncomingCall(null);
          setStatus("Line open. Mira is on the call.");
        });
        device.on("disconnect", () => {
          if (cancelled) {
            return;
          }
          setCallActive(false);
          setIncomingCall(null);
          activeCallRef.current = null;
          setStatus("The call ended. The line is idle.");
        });
        device.on("error", (deviceError) => {
          if (cancelled) {
            return;
          }
          setError(deviceError.message || "Voice SDK error.");
        });

        await device.register();
        if (!cancelled) {
          setTransport("voice");
          setStatus("Voice leg registered. Waiting for Mira to call.");
        }
      } catch (cause) {
        deviceRef.current?.destroy();
        deviceRef.current = null;
        if (!cancelled) {
          setTransport("simulation");
          setStatus("The voice leg is unavailable. The simulation line is active.");
          setError(cause instanceof Error ? cause.message : "Voice SDK failed to start.");
        }
      }
    };

    void boot();

    return () => {
      cancelled = true;
      activeCallRef.current = null;
      deviceRef.current?.destroy();
      deviceRef.current = null;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "end", behavior: "auto" });
  }, [transcript.length, ending]);

  const speak = (text: string) => {
    if (!speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.98;
    utterance.pitch = 1;
    const voice = window.speechSynthesis
      .getVoices()
      .find((candidate) => /female|samantha|karen|serena|zira/i.test(candidate.name));
    if (voice) {
      utterance.voice = voice;
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const handlePickUp = () => {
    if (incomingCall) {
      try {
        incomingCall.accept();
        setStatus("Answering the incoming call.");
      } catch {
        setError("The incoming call could not be answered.");
      }
      return;
    }
    setNotice("No incoming leg yet. Ask the judge panel to trigger the callback.");
  };

  const handleHangUp = () => {
    if (incomingCall) {
      incomingCall.reject();
      setIncomingCall(null);
      setStatus("The incoming call was declined.");
      return;
    }
    const call = activeCallRef.current;
    if (call) {
      call.disconnect();
      setStatus("Hanging up.");
    }
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || !sessionKey || sending) {
      return;
    }

    setSending(true);
    setError(null);
    setNotice(null);
    setTranscript((previous) => [...previous, { role: "caller", text }]);
    setInput("");

    try {
      const response = await fetch("/api/simulate/turn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey, text }),
      });
      const payload = (await response.json().catch(() => null)) as
        | SimulateTurnResponse
        | { error?: string }
        | null;

      if (!response.ok) {
        throw new Error(
          payload && "error" in payload && payload.error
            ? payload.error
            : `Turn failed (${response.status}).`,
        );
      }
      if (!payload || !("reply" in payload)) {
        throw new Error("The line returned an empty response.");
      }

      setTranscript((previous) => [
        ...previous,
        { role: "mira", text: payload.reply },
      ]);
      setChapter(payload.session.chapter);
      setTrust(payload.session.trust);
      setNodes(Array.isArray(payload.nodes) ? payload.nodes.length : 0);
      setEnding(payload.ending ?? null);
      speak(payload.reply);
    } catch (cause) {
      setTranscript((previous) => previous.slice(0, -1));
      setInput(text);
      setError(
        cause instanceof Error ? cause.message : "The turn could not be completed.",
      );
    } finally {
      setSending(false);
    }
  };

  const handleMic = () => {
    const globalWindow = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition =
      globalWindow.SpeechRecognition ?? globalWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setNotice("Speech recognition is not available in this browser. Type instead.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const heard = event.results[0]?.[0]?.transcript;
      if (heard) {
        setInput(heard);
      }
    };
    recognition.onerror = () => {
      setNotice("Speech recognition stopped. Type instead.");
    };
    recognition.start();
  };

  const isPstnCopy = modeParam === "pstn";
  const modeLabel =
    transport === "voice"
      ? "VOICE LEG"
      : transport === "simulation"
        ? "SIMULATION"
        : "BOOTING";

  return (
    <div className="min-h-screen bg-[#111417] text-[#EFECE6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-[#C85A32] focus:bg-[#111417] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:tracking-[0.1em] focus:text-[#EFECE6]"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]/92 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <a
            href="/"
            className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            aria-label="Off by One home"
          >
            <OffByOneLogo variant="compact" theme="dark" size={30} />
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#A6B0B9] transition-colors hover:text-[#EFECE6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Experience
          </a>
        </div>
      </header>

      <main
        id="main-content"
        className="obo-hairline-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1360px] border-x border-[#262C33]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <section className="p-6 sm:p-10 lg:col-span-5 lg:border-r lg:border-[#262C33] lg:px-10 lg:py-10">
            <p className="border-l-2 border-[#C85A32] pl-3 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              CALL {String(chapter).padStart(2, "0")} OF 05 /{" "}
              {CHAPTER_TITLES[chapter].toUpperCase()} / {modeLabel}
            </p>

            <h1 className="mt-5 font-serif text-5xl font-normal leading-[1.04] tracking-[-0.02em] text-[#EFECE6] sm:text-6xl">
              Pick up the <em className="italic text-[#C85A32]">line.</em>
            </h1>

            <p className="mt-5 max-w-[520px] font-display text-[15px] leading-[1.65] text-obo-text-soft sm:text-base">
              {isPstnCopy
                ? "PSTN mode is copy only. Dial the published judge number from the README. This page never places a PSTN call."
                : "Browser leg through the Twilio Voice SDK. If credentials are absent the line falls back to a text simulation of the same state machine."}
            </p>

            <p className="mt-5 border border-[#262C33] bg-[#13171B] px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#A6B0B9]">
              AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED
            </p>

            <div className="mt-6 border border-[#262C33] bg-[#13171B]">
              <div className="flex items-center justify-between gap-3 border-b border-[#262C33] px-4 py-3">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A6B0B9]">
                  <Radio className="h-3.5 w-3.5 text-[#C85A32]" strokeWidth={1.75} aria-hidden="true" />
                  {modeLabel}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
                  {transport === "voice" ? "REGISTERED" : "TEXT FALLBACK"}
                </span>
              </div>

              <p className="px-4 py-3 font-mono text-xs leading-relaxed text-[#EFECE6]" role="status">
                {status}
              </p>

              <div className="flex gap-2 border-t border-[#262C33] px-4 py-3">
                <button
                  type="button"
                  onClick={handlePickUp}
                  disabled={transport !== "voice" || !incomingCall}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 bg-obo-terracotta-aa px-4 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-obo-terracotta-soft hover:text-obo-obsidian disabled:cursor-not-allowed disabled:bg-obo-surface-7 disabled:text-obo-text-muted"
                >
                  <Phone className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Pick Up
                </button>
                <button
                  type="button"
                  onClick={handleHangUp}
                  disabled={!incomingCall && !callActive}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center border border-obo-hairline-control px-4 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#55616D] hover:bg-obo-surface-7 disabled:cursor-not-allowed disabled:text-obo-text-muted"
                >
                  Hang Up
                </button>
              </div>

              <p className="border-t border-[#262C33] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">
                {transport === "voice"
                  ? "The browser leg rings on the outbound callback path."
                  : "Voice credentials are absent, so the text console below drives the real state machine."}
              </p>
            </div>

            <form onSubmit={handleSend} className="mt-6 border border-[#262C33] bg-[#13171B]">
              <label
                htmlFor="simulate-input"
                className="block border-b border-[#262C33] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7C8792]"
              >
                Simulation console
              </label>
              <div className="flex items-center gap-2 px-3 py-3">
                <input
                  id="simulate-input"
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  maxLength={1000}
                  placeholder={
                    transport === "voice"
                      ? "Type a fallback line for the same session"
                      : "Say something to Mira"
                  }
                  className="min-h-[40px] flex-1 border border-[#262C33] bg-[#111417] px-3 font-mono text-sm text-[#EFECE6] placeholder:text-obo-text-muted focus:border-[#C85A32] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E]"
                />
                <button
                  type="button"
                  onClick={handleMic}
                  aria-label="Dictate a line"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#262C33] text-[#A6B0B9] transition-colors hover:border-[#55616D] hover:text-[#EFECE6]"
                >
                  <Mic className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="submit"
                  disabled={sending || !input.trim() || !sessionKey}
                  aria-busy={sending}
                  className="inline-flex min-h-[40px] items-center gap-2 border border-[#C85A32]/70 bg-[#C85A32]/10 px-4 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:bg-[#C85A32]/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  {sending ? "Sending" : "Send"}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262C33] px-4 py-2">
                <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">
                  <input
                    type="checkbox"
                    checked={speakReplies}
                    onChange={(event) => setSpeakReplies(event.target.checked)}
                    className="h-3 w-3 accent-[#C85A32]"
                  />
                  Speak replies
                </label>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-obo-text-muted">
                  {sending ? "PROCESSING TURN" : "ENTER TO SEND"}
                </span>
              </div>
            </form>

            {error ? (
              <p
                role="alert"
                className="mt-4 border border-[#C85A32]/60 bg-obo-surface-danger px-3 py-2 font-mono text-[11px] leading-relaxed text-[#E8845E]"
              >
                {error}
              </p>
            ) : null}
            {notice ? (
              <p
                role="status"
                aria-live="polite"
                className="mt-4 border border-[#262C33] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#A6B0B9]"
              >
                {notice}
              </p>
            ) : null}
          </section>

          <section className="flex min-h-[480px] flex-col lg:col-span-7">
            <div className="flex items-center justify-between gap-3 border-b border-[#262C33] px-4 py-3 sm:px-6">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EFECE6]">
                Transcript
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
                {transcript.length} TURNS | TEXT ONLY
              </span>
            </div>

            <div
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              aria-label="Call transcript"
              className="obo-scroll flex-1 overflow-y-auto px-4 py-4 sm:px-6"
            >
              {transcript.length === 0 ? (
                <div className="border border-dashed border-[#262C33] px-4 py-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#7C8792]">
                    No turns yet
                  </p>
                  <p className="mt-2 max-w-[460px] font-display text-sm leading-relaxed text-[#A6B0B9]">
                    The transcript appears after the first turn. Audio is never
                    stored. Only text is written to the isolated session graph.
                  </p>
                </div>
              ) : (
                <ol className="space-y-4">
                  {transcript.map((line, index) => (
                    <li key={`${index}-${line.role}`} className="grid gap-1">
                      <span
                        className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
                          line.role === "mira" ? "text-[#E8845E]" : "text-[#7C8792]"
                        }`}
                      >
                        {line.role === "mira" ? "Mira" : "Caller"}
                      </span>
                      <p
                        className={`max-w-[640px] border-l-2 pl-3 text-sm leading-relaxed ${
                          line.role === "mira"
                            ? "border-[#C85A32] text-[#EFECE6]"
                            : "border-[#36404A] text-obo-text-soft"
                        }`}
                      >
                        {line.text}
                      </p>
                    </li>
                  ))}
                </ol>
              )}

              {ending ? (
                <div className="mt-6 border border-[#C85A32]/70 bg-obo-surface-ending p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E8845E]">
                    Ending / {ending.branch.replace(/_/g, " ")}
                  </p>
                  <h3 className="mt-2 font-serif text-3xl leading-tight text-[#EFECE6]">
                    {ending.title}
                  </h3>
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">
                    {ending.condition}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-obo-text-soft">
                    {ending.description}
                  </p>
                </div>
              ) : null}

              <div ref={transcriptEndRef} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#262C33] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#A6B0B9] sm:px-6">
              <span>
                CHAPTER: <strong className="text-[#EFECE6]">{String(chapter).padStart(2, "0")}</strong>
              </span>
              <span>
                TRUST: <strong className="text-[#EFECE6]">{trust}/100</strong>
              </span>
              <span>
                NODES: <strong className="text-[#EFECE6]">{String(nodes).padStart(2, "0")}</strong>
              </span>
              <span className="truncate text-[#7C8792]" title={sessionKey ?? ""}>
                {sessionKey ?? "SESSION PENDING"}
              </span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
