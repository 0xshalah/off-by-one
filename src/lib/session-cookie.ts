/**
 * Signed session and judge cookies.
 *
 * Browser sessions are represented by `client:web_<uuid>` keys and must prove
 * ownership with an HMAC-signed `obo_session` cookie. Judge access is a separate
 * `obo_judge` cookie minted after the judge access key is verified. Both
 * cookies are HttpOnly, SameSite=Lax, and scoped to the whole site.
 *
 * The `Secure` attribute is added only when the configured public base URL is
 * HTTPS. This app is frequently demoed over plain `http://localhost:3100`
 * using a production `next start` build, and a Secure cookie would be rejected
 * by the browser there. Production deployments should set
 * `PUBLIC_BASE_URL=https://...` so cookies are marked Secure.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import { loadConfig } from "./config";

export const SESSION_COOKIE_NAME = "obo_session";
export const JUDGE_COOKIE_NAME = "obo_judge";

const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

interface SessionPayload {
  k: string;
  t: number;
}

interface JudgePayload {
  j: true;
  t: number;
}

function toBase64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

function signaturesMatch(provided: string, expected: string): boolean {
  let left: Buffer;
  let right: Buffer;
  try {
    left = Buffer.from(provided, "base64url");
    right = Buffer.from(expected, "base64url");
  } catch {
    return false;
  }
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function createToken(payload: SessionPayload | JudgePayload, secret: string): string {
  const body = toBase64Url(JSON.stringify(payload));
  return `${body}.${sign(body, secret)}`;
}

function decodeToken(value: string | undefined, secret: string): unknown {
  if (!value) return null;
  const separator = value.lastIndexOf(".");
  if (separator <= 0 || separator === value.length - 1) return null;

  const body = value.slice(0, separator);
  const providedSignature = value.slice(separator + 1);
  const expectedSignature = sign(body, secret);
  if (!signaturesMatch(providedSignature, expectedSignature)) return null;

  try {
    const decoded = Buffer.from(body, "base64url").toString("utf8");
    return JSON.parse(decoded) as unknown;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function signSessionCookie(sessionKey: string, secret: string): string {
  return createToken({ k: sessionKey, t: Date.now() }, secret);
}

export function signJudgeCookie(secret: string): string {
  return createToken({ j: true, t: Date.now() }, secret);
}

export function verifySessionCookie(
  value: string | undefined,
  secret: string,
): string | null {
  const payload = decodeToken(value, secret);
  if (!isRecord(payload)) return null;
  if (typeof payload.k !== "string" || payload.k.length === 0) return null;
  if (!isTimestamp(payload.t)) return null;
  return payload.k;
}

export function verifyJudgeCookie(
  value: string | undefined,
  secret: string,
): boolean {
  const payload = decodeToken(value, secret);
  if (!isRecord(payload)) return false;
  if (payload.j !== true) return false;
  if (!isTimestamp(payload.t)) return false;
  return true;
}

export function readCookie(
  request: Request,
  name: string,
): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const cookieName = part.slice(0, separator).trim();
    if (cookieName !== name) continue;
    const rawValue = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }

  return undefined;
}

export function isBrowserSessionKey(key: string): boolean {
  return key.startsWith("client:web_");
}

export function isPstnSessionKey(key: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(key);
}

function useSecureCookies(): boolean {
  try {
    return loadConfig().publicBaseUrl.startsWith("https://");
  } catch {
    return false;
  }
}

export function setSessionCookie(
  response: NextResponse,
  sessionKey: string,
  secret: string,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, signSessionCookie(sessionKey, secret), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    secure: useSecureCookies(),
  });
}

export function setJudgeCookie(response: NextResponse, secret: string): void {
  response.cookies.set(JUDGE_COOKIE_NAME, signJudgeCookie(secret), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    secure: useSecureCookies(),
  });
}

export function clearJudgeCookie(response: NextResponse): void {
  response.cookies.set(JUDGE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: useSecureCookies(),
  });
}
