/**
 * Request authorization for session-scoped API routes.
 *
 * Browser keys must present a signed cookie that matches the key. PSTN keys
 * (E.164 phone numbers) are only readable with judge access. Judge access is
 * proven by a signed judge cookie, or by the `x-judge-pin` header that scripts
 * and tests use to bootstrap judge access without a browser cookie.
 *
 * No raw session keys, judge keys or secrets are ever logged here.
 */

import { timingSafeEqual } from "node:crypto";
import {
  JUDGE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  isBrowserSessionKey,
  isPstnSessionKey,
  readCookie,
  verifyJudgeCookie,
  verifySessionCookie,
} from "./session-cookie";

export type SessionAuth =
  | { ok: true; judge: boolean }
  | {
      ok: false;
      status: 401 | 403;
      body: { error: string; message: string };
    };

const SESSION_REQUIRED: SessionAuth = {
  ok: false,
  status: 401,
  body: {
    error: "SESSION_REQUIRED",
    message: "A valid session cookie is required for this session.",
  },
};

const JUDGE_REQUIRED: SessionAuth = {
  ok: false,
  status: 403,
  body: {
    error: "JUDGE_REQUIRED",
    message: "Judge access is required for PSTN sessions.",
  },
};

function timingSafeStringEquals(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  if (leftBuffer.length === 0 || leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function authorizeSession(
  request: Request,
  sessionKey: string,
  secret: string,
  judgeKey: string,
): SessionAuth {
  const judgeCookie = readCookie(request, JUDGE_COOKIE_NAME);
  const hasJudgeCookie = verifyJudgeCookie(judgeCookie, secret);

  const judgeHeader = request.headers.get("x-judge-pin") ?? "";
  const hasJudgeHeader =
    judgeKey.length > 0 &&
    judgeHeader.length > 0 &&
    timingSafeStringEquals(judgeHeader, judgeKey);

  if (hasJudgeCookie || hasJudgeHeader) {
    return { ok: true, judge: true };
  }

  if (isBrowserSessionKey(sessionKey)) {
    const sessionCookie = readCookie(request, SESSION_COOKIE_NAME);
    const verifiedKey = verifySessionCookie(sessionCookie, secret);
    if (verifiedKey !== null && timingSafeStringEquals(verifiedKey, sessionKey)) {
      return { ok: true, judge: false };
    }
    return SESSION_REQUIRED;
  }

  if (isPstnSessionKey(sessionKey)) {
    return JUDGE_REQUIRED;
  }

  return SESSION_REQUIRED;
}
