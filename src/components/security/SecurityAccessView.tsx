"use client";

import React from "react";
import { Lock, Unlock } from "lucide-react";
import { JudgePstnUnlockPanel } from "./JudgePstnUnlockPanel";
import { RateLimitBanner } from "./RateLimitBanner";
import type { SecurityAccessData } from "./security.types";

export interface SecurityAccessViewProps {
  data: SecurityAccessData;
  authorized: boolean;
  judgeKeyInput: string;
  onJudgeKeyChange: (value: string) => void;
  onUnlock: () => void;
  onLock: () => void;
  onSwitchToBrowserSession: () => void;
  unlockError: string | null;
  isUnlocking: boolean;
  cooldownSec: number;
  onOpenWorkspace?: () => void;
}

/**
 * Presentational Security & Access workspace for /judge.
 *
 * The page owns the tab, fetch, unlock, and lock state. This view only renders
 * the snapshot it receives. It is a section-level surface: the page keeps the
 * single <main> and <h1>, so every column here is a <section> with an <h2>.
 */
export function SecurityAccessView({
  data,
  authorized,
  judgeKeyInput,
  onJudgeKeyChange,
  onUnlock,
  onLock,
  onSwitchToBrowserSession,
  unlockError,
  isUnlocking,
  cooldownSec,
  onOpenWorkspace,
}: SecurityAccessViewProps) {
  const cooldownActive = cooldownSec > 0;
  const pstnSelected = data.publicBrowserSession.statusLine === "PSTN SESSION";
  const fallbackSessionKey = data.pstnInspection.fallbackSessionKey;

  return (
    <div className="grid w-full grid-cols-1 lg:col-span-12 lg:grid-cols-12">
      {/* COLUMN 01: RATE LIMIT AND SESSION INTEGRITY */}
      <section
        aria-labelledby="security-col-1"
        className="flex flex-col border-b border-[#262C33] p-4 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="security-col-1"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
            >
              01 // RATE LIMIT &amp; SESSION INTEGRITY
            </h2>
            {onOpenWorkspace ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="min-h-[28px] border border-[#36404A] bg-[#161B20] px-2 font-mono text-[9px] uppercase tracking-[0.08em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                Back to workspace
              </button>
            ) : null}
          </div>

          {cooldownActive ? (
            <RateLimitBanner
              remainingSeconds={cooldownSec}
              totalWindowSeconds={data.rateLimit.windowTotalSeconds}
              detailText={data.rateLimit.maskedSource}
            />
          ) : (
            <div className="border border-[#262C33] bg-[#13171B] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C33] pb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
                <span>RATE LIMITER // POLICY</span>
                <span className="text-[10px] font-normal text-[#A6B0B9]">
                  60S WINDOW
                </span>
              </div>
              <dl className="mt-3 divide-y divide-[#262C33] font-mono text-[11px]">
                <div className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-[#7C8792]">TOKEN</dt>
                  <dd className="text-right text-[#EFECE6]">20 / MIN</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-[#7C8792]">SIMULATE</dt>
                  <dd className="text-right text-[#EFECE6]">30 / MIN</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-[#7C8792]">RESET</dt>
                  <dd className="text-right text-[#EFECE6]">10 / MIN</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-[#7C8792]">UNLOCK</dt>
                  <dd className="text-right text-[#EFECE6]">5 / MIN</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-[#7C8792]">IP CONCURRENT</dt>
                  <dd className="text-right text-[#EFECE6]">
                    IN-MEMORY / SINGLE PROCESS
                  </dd>
                </div>
              </dl>
              <p className="mt-3 break-words font-mono text-[10px] leading-[1.6] text-[#7C8792]">
                Limits are enforced server side in a sliding window. A 429
                response activates the cooldown meter in this column.
              </p>
            </div>
          )}

          <div className="border border-[#262C33] bg-[#13171B] p-4">
            <div className="border-b border-[#262C33] pb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
              SESSION INTEGRITY
            </div>
            <dl className="mt-3 divide-y divide-[#262C33] font-mono text-[11px]">
              <div className="flex flex-wrap justify-between gap-2 py-2.5">
                <dt className="text-[#7C8792]">COOKIE</dt>
                <dd className="break-words text-right text-[#EFECE6]">
                  {data.sessionIntegrity.cookieStatus}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 py-2.5">
                <dt className="text-[#7C8792]">CSRF / ORIGIN</dt>
                <dd className="break-words text-right text-[#EFECE6]">
                  {data.sessionIntegrity.csrfStatus}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 py-2.5">
                <dt className="text-[#7C8792]">SESSION TYPE</dt>
                <dd className="break-words text-right text-[#EFECE6]">
                  {data.sessionIntegrity.sessionType}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 py-2.5">
                <dt className="text-[#7C8792]">ORIGIN CHECK</dt>
                <dd className="break-words text-right text-[#EFECE6]">
                  {data.sessionIntegrity.originStatus}
                </dd>
              </div>
            </dl>
          </div>

          <div className="border border-[#262C33] bg-[#13171B] p-4">
            <div className="border-b border-[#262C33] pb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
              TOKEN BUCKET TELEMETRY
            </div>
            <dl className="mt-3 divide-y divide-[#262C33] font-mono text-[11px]">
              <div className="flex flex-wrap justify-between gap-2 py-2.5">
                <dt className="text-[#7C8792]">TOKEN BUCKET</dt>
                <dd className="text-right text-[#EFECE6]">
                  {data.rateLimit.tokenBucket.used} /{" "}
                  {data.rateLimit.tokenBucket.capacity} REQUESTS
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 py-2.5">
                <dt className="text-[#7C8792]">REFILL RATE</dt>
                <dd className="break-words text-right text-[#EFECE6]">
                  {data.rateLimit.tokenBucket.refillRate}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 py-2.5">
                <dt className="text-[#7C8792]">IP CONCURRENT</dt>
                <dd className="break-words text-right text-[#EFECE6]">
                  {data.rateLimit.tokenBucket.ipConcurrentLimit}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* COLUMN 02: ACTIVE SESSIONS AND PSTN PRIVACY */}
      <section
        aria-labelledby="security-col-2"
        className="flex flex-col border-b border-[#262C33] p-4 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r"
      >
        <div className="space-y-5">
          <h2
            id="security-col-2"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
          >
            02 // ACTIVE SESSIONS &amp; PSTN PRIVACY
          </h2>

          <p className="font-serif text-2xl leading-[1.1] tracking-[-0.02em] sm:text-3xl">
            <span className="block text-[#EFECE6]">Isolated sessions.</span>
            <span className="block italic text-[#C85A32]">
              Privacy locked by design.
            </span>
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 border border-[#262C33] bg-[#13171B] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.08em]">
            <span className="text-[#7C8792]">JUDGE ACCESS</span>
            <span
              className={
                authorized
                  ? "inline-flex items-center gap-1.5 text-[#EFECE6]"
                  : "inline-flex items-center gap-1.5 text-[#E8845E]"
              }
            >
              <span
                aria-hidden="true"
                className={`inline-block h-1.5 w-1.5 ${
                  authorized ? "bg-[#C85A32]" : "bg-[#55616D]"
                }`}
              />
              {authorized ? "AUTHORIZED" : "UNAUTHORIZED"}
            </span>
          </div>

          {cooldownActive && pstnSelected && !data.pstnInspection.authorized ? (
            <RateLimitBanner
              remainingSeconds={cooldownSec}
              totalWindowSeconds={data.rateLimit.windowTotalSeconds}
              detailText="JUDGE UNLOCK THROTTLED // RETRY AFTER COOLDOWN"
              compact
            />
          ) : null}

          {data.pstnInspection.authorized ? (
            <div className="border border-[#36404A] border-l-[3px] border-l-[#C85A32] bg-[#161B20] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C33] pb-2.5 font-mono text-[11px] uppercase tracking-[0.1em]">
                <span className="inline-flex items-center gap-2 text-[#EFECE6]">
                  <Unlock
                    className="h-3.5 w-3.5 text-[#E8845E]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    {pstnSelected ? "E.164 PSTN INSPECTION" : "SESSION INSPECTION"}{" "}
                    [AUTHORIZED // 200 OK]
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onLock}
                  className="min-h-[30px] border border-[#36404A] bg-[#111417] px-2.5 py-1 font-mono text-[10px] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                >
                  Lock
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs text-[#EFECE6]">
                <span className="break-all">{data.pstnInspection.maskedNumber}</span>
                <span className="text-[10px] text-[#A6B0B9]">
                  {data.pstnInspection.bearerTag}
                </span>
              </div>
              <p className="mt-2 break-words font-mono text-[10px] leading-[1.6] text-[#A6B0B9]">
                {data.pstnInspection.restrictionMessage}
              </p>
            </div>
          ) : (
            <JudgePstnUnlockPanel
              authorized={false}
              maskedNumber={data.pstnInspection.maskedNumber}
              bearerTag={data.pstnInspection.bearerTag}
              restrictionMessage={data.pstnInspection.restrictionMessage}
              fallbackSessionKey={fallbackSessionKey}
              judgeKeyInput={judgeKeyInput}
              onJudgeKeyChange={onJudgeKeyChange}
              onUnlock={onUnlock}
              onLock={onLock}
              onSwitchToBrowserSession={
                fallbackSessionKey ? onSwitchToBrowserSession : undefined
              }
              errorMessage={unlockError}
              isSubmitting={isUnlocking}
            />
          )}

          <div className="border border-[#262C33] bg-[#13171B] p-4 font-mono">
            <div className="break-all border-b border-[#262C33] pb-2.5 text-[11px] font-semibold text-[#EFECE6]">
              PUBLIC BROWSER SESSION: {data.publicBrowserSession.sessionKey}
            </div>
            <div className="mt-3 space-y-1.5 text-[11px]">
              <div className="break-words text-[#C8D1D9]">
                {data.publicBrowserSession.statusLine}
              </div>
              <div className="break-words text-[#A6B0B9]">
                {data.publicBrowserSession.trustLine}
              </div>
              <p className="break-words pt-2 text-[#7C8792]">
                {data.publicBrowserSession.lastTurn}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* COLUMN 03: AUDIT LOG AND ENFORCED ENDPOINTS */}
      <section
        aria-labelledby="security-col-3"
        className="flex flex-col p-4 sm:p-6 lg:col-span-4"
      >
        <div className="space-y-5">
          <h2
            id="security-col-3"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
          >
            03 // SECURITY AUDIT &amp; GATEWAY STATUS
          </h2>

          <div className="border border-[#262C33] bg-[#13171B] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C33] pb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
              <span>LIVE SECURITY AUDIT LOG</span>
              <span className="text-[10px] font-normal text-[#A6B0B9]">
                {data.auditLog.length} EVENT
                {data.auditLog.length === 1 ? "" : "S"}
              </span>
            </div>
            {data.auditLog.length === 0 ? (
              <p className="mt-3 border border-[#262C33] bg-[#14191E] px-3 py-3 font-mono text-[11px] text-[#7C8792]">
                No security events observed yet.
              </p>
            ) : (
              <ul className="mt-3.5 space-y-3 font-mono text-[11px] leading-[1.55]">
                {data.auditLog.map((event) => (
                  <li
                    key={event.id}
                    className="grid grid-cols-[52px_minmax(0,1fr)] gap-2"
                  >
                    <span className="text-[#7C8792]">{event.time}</span>
                    <div className="min-w-0">
                      <span className="break-all text-[#EFECE6]">
                        {event.method} {event.path}
                      </span>
                      <div
                        className={
                          event.status === 429 ||
                          event.status === 403 ||
                          event.status === 401
                            ? "break-words text-[#E8845E]"
                            : "break-words text-[#A6B0B9]"
                        }
                      >
                        {event.note}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-[#262C33] bg-[#13171B] p-4">
            <div className="border-b border-[#262C33] pb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
              ENFORCED ENDPOINTS
            </div>
            <dl className="obo-scroll mt-3 max-h-[340px] divide-y divide-[#262C33] overflow-y-auto font-mono text-[10.5px]">
              {data.enforcedEndpoints.map((endpoint) => (
                <div
                  key={endpoint.path}
                  className="flex flex-wrap justify-between gap-1.5 py-2.5 pr-1"
                >
                  <dt className="break-all text-[#C8D1D9]">{endpoint.path}</dt>
                  <dd className="break-words text-right text-[#EFECE6]">
                    {endpoint.policy}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="border border-[#262C33] bg-[#13171B] px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">
            <span className="break-words">
              {data.sessionIntegrity.cryptoSummary}
            </span>
            <span className="mt-1 block break-words text-[#A6B0B9]">
              <Lock
                className="mr-1.5 inline h-3 w-3 align-[-2px] text-[#E8845E]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              Signed HttpOnly // rate limiter active
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

export default SecurityAccessView;
