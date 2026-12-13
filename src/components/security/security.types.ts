/**
 * Shared security workspace types.
 *
 * Adapted from the security access kit. These types describe the read-only
 * snapshot rendered by `SecurityAccessView`. The real application builds the
 * snapshot with `buildSecurityAccessData`; no mock JSON is used.
 */

export type HttpSecurityCode = 200 | 401 | 403 | 429;

export interface RateLimitState {
  active: boolean;
  statusCode: 429;
  endpoint: string;
  maskedSource: string;
  retryAfterSeconds: number;
  windowTotalSeconds: number;
  tokenBucket: {
    used: number;
    capacity: number;
    refillRate: string;
    ipConcurrentLimit: string;
  };
}

export interface PstnInspectionState {
  authorized: boolean;
  statusCode: 200 | 403;
  maskedNumber: string;
  bearerTag: string;
  restrictionMessage: string;
  fallbackSessionKey: string;
}

export interface SecurityAuditEvent {
  id: string;
  time: string;
  method: "GET" | "POST" | "DELETE";
  path: string;
  status: HttpSecurityCode;
  note: string;
}

export interface EnforcedEndpointRule {
  path: string;
  policy: string;
}

export interface SecurityAccessData {
  sessionIntegrity: {
    cookieStatus: string;
    csrfStatus: string;
    sessionType: string;
    originStatus: string;
    cryptoSummary: string;
  };
  rateLimit: RateLimitState;
  pstnInspection: PstnInspectionState;
  publicBrowserSession: {
    sessionKey: string;
    statusLine: string;
    trustLine: string;
    lastTurn: string;
  };
  auditLog: SecurityAuditEvent[];
  enforcedEndpoints: EnforcedEndpointRule[];
  footer: {
    left: string;
    center: string;
    right: string;
  };
}
