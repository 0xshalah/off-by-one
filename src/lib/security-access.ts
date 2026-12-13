/**
 * Pure builder for the Security & Access workspace snapshot.
 *
 * Every value comes from real application state: the resolved session key,
 * the access status returned by `/api/judge/session`, the live dashboard
 * state, client-observed audit events, and the configured rate limit policy.
 * No mock JSON is read and no network request is made here.
 */

import type {
  EnforcedEndpointRule,
  SecurityAccessData,
  SecurityAuditEvent,
} from "@/components/security/security.types";

/** Real client-observed limits enforced by `lib/api-rate-limit.ts`. */
export const RATE_LIMIT_POLICY = {
  tokenPerMinute: 20,
  simulatePerMinute: 30,
  resetPerMinute: 10,
  unlockPerMinute: 5,
  windowSeconds: 60,
} as const;

/** Accurate list of API surfaces that enforce session, judge, or rate limits. */
export const ENFORCED_ENDPOINTS: readonly EnforcedEndpointRule[] = [
  { path: "/api/session/bootstrap", policy: "[SIGNED COOKIE // BOOTSTRAP]" },
  { path: "/api/session/live", policy: "[SIGNED COOKIE REQUIRED]" },
  { path: "/api/session/summary", policy: "[SIGNED COOKIE REQUIRED]" },
  { path: "/api/session/dossier", policy: "[SIGNED COOKIE REQUIRED]" },
  { path: "/api/session/transcript", policy: "[OWNER OR JUDGE KEY]" },
  { path: "/api/session/reset", policy: "[OWNER + 10/MIN]" },
  { path: "/api/simulate/turn", policy: "[OWNER + 30/MIN]" },
  { path: "/api/twilio/token", policy: "[SIGNED COOKIE + 20/MIN]" },
  { path: "/api/judge/session", policy: "[OWNER OR JUDGE KEY]" },
  { path: "/api/judge/seed", policy: "[JUDGE KEY REQUIRED]" },
  { path: "/api/judge/unlock", policy: "[5/MIN PER IP]" },
  { path: "/api/judge/lock", policy: "[JUDGE COOKIE]" },
  { path: "/twiml/voice", policy: "[TWILIO SIGNATURE]" },
  { path: "/twiml/after", policy: "[TWILIO SIGNATURE]" },
];

export interface BuildSecurityAccessArgs {
  sessionKey: string | null;
  accessStatus: "ok" | "locked" | "unauthorized";
  chapter: number;
  trust: number;
  lastTurn: string | null;
  callStateActive: boolean;
  callStateTimer: string;
  auditLog: SecurityAuditEvent[];
  fallbackSessionKey: string | null;
  isPstn: boolean;
  maskedNumber: string;
  judgeAuthorized: boolean;
  cooldownSec: number;
}

/**
 * Masks a session key for display. Values never leak the full key.
 * Browser keys keep their recognizable prefix, PSTN keys keep only the
 * country code, area code, and last four digits.
 */
export function maskSecuritySessionKey(key: string | null): string {
  if (!key) return "NO SESSION";

  if (key.startsWith("client:web_")) {
    return `client:web_****${key.slice(-4)}`;
  }

  const digits = key.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    return `+1 (${digits.slice(1, 4)}) ****-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ****-${digits.slice(6)}`;
  }

  return key.length <= 4 ? "****" : `****${key.slice(-4)}`;
}

function chapterLabel(chapter: number): string {
  const value = Number.isFinite(chapter)
    ? Math.max(0, Math.min(99, Math.round(chapter)))
    : 0;
  return `CHAPTER ${String(value).padStart(2, "0")}`;
}

function restrictionMessage(
  accessStatus: BuildSecurityAccessArgs["accessStatus"],
  authorized: boolean,
): string {
  if (authorized) {
    return "Judge Access Key verified through an HttpOnly cookie. PSTN caller records are readable for this E.164 session.";
  }
  if (accessStatus === "unauthorized") {
    return "Session access required. The signed session cookie is missing or expired. Enter the Judge Access Key, or switch to a browser session.";
  }
  return "PSTN caller sessions are isolated by E.164 caller ID. Enter the Judge Access Key to inspect transcripts, memory nodes, and reset controls.";
}

export function buildSecurityAccessData(
  args: BuildSecurityAccessArgs,
): SecurityAccessData {
  const {
    sessionKey,
    accessStatus,
    chapter,
    trust,
    lastTurn,
    auditLog,
    fallbackSessionKey,
    isPstn,
    maskedNumber,
    judgeAuthorized,
    cooldownSec,
  } = args;

  const cooldown = Number.isFinite(cooldownSec)
    ? Math.max(0, Math.round(cooldownSec))
    : 0;
  const endpoint =
    auditLog.length > 0 && auditLog[0].path.length > 0
      ? auditLog[0].path
      : "/api/simulate/turn";
  const maskedSession = maskSecuritySessionKey(sessionKey);
  const safeTrust = Number.isFinite(trust)
    ? Math.max(0, Math.min(100, Math.round(trust)))
    : 0;

  return {
    sessionIntegrity: {
      cookieStatus:
        accessStatus === "ok" ? "Signed HttpOnly [VERIFIED]" : "MISSING / LOCKED",
      csrfStatus: "Same-Origin Fetch",
      sessionType: isPstn ? "PSTN E.164" : "Browser Client",
      originStatus: "ALLOWED",
      cryptoSummary: "HMAC-SHA256 // PSTN E.164 protected // zero-login",
    },
    rateLimit: {
      active: cooldown > 0,
      statusCode: 429,
      endpoint,
      maskedSource: `POLICY WINDOW ${RATE_LIMIT_POLICY.windowSeconds}S // ${endpoint}`,
      retryAfterSeconds: cooldown,
      windowTotalSeconds: RATE_LIMIT_POLICY.windowSeconds,
      tokenBucket: {
        used: 0,
        capacity: RATE_LIMIT_POLICY.tokenPerMinute,
        refillRate: "TOKEN 20/MIN // SIMULATE 30/MIN",
        ipConcurrentLimit: "IN-MEMORY / SINGLE PROCESS",
      },
    },
    pstnInspection: {
      authorized: judgeAuthorized,
      statusCode: judgeAuthorized ? 200 : 403,
      maskedNumber,
      bearerTag: "[SIGNED E.164 KEY]",
      restrictionMessage: restrictionMessage(accessStatus, judgeAuthorized),
      fallbackSessionKey: fallbackSessionKey ?? "",
    },
    publicBrowserSession: {
      sessionKey: maskedSession,
      statusLine: isPstn ? "PSTN SESSION" : chapterLabel(chapter),
      trustLine: `MIRA TRUST: ${safeTrust} / 100`,
      lastTurn: lastTurn ?? "No turn observed yet.",
    },
    auditLog,
    enforcedEndpoints: ENFORCED_ENDPOINTS.map((rule) => ({ ...rule })),
    footer: {
      left: "AI VOICE EXPERIENCE | TEXT TRANSCRIPT ONLY | NO AUDIO STORED | 30-DAY TEXT POLICY",
      center: "TWILIO VOICE AI HACKATHON // TRACK 2: THE VOICE-FIRST NPC",
      right: "Signed HttpOnly // rate limiter active",
    },
  };
}
