import type { ReactNode } from "react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import {
  BUDGET_SEGMENTS,
  BUDGET_TRIM_STEPS,
  DOCS_META,
  DOCS_SECTIONS,
  FAILOVER_ROWS,
  FOOTER_CLAIMS,
  HARD_SPECS,
  KNOWN_GAPS,
  PRIVACY_RULES,
  RATE_LIMIT_ROWS,
  RETENTION_ROWS,
  ROUTE_GROUPS,
  SCHEMA_TABLES,
  TEMPLATE_LABELS,
  TWIML_SAMPLE_META,
  TWIML_TEMPLATE,
  type FailoverStatus,
  type GapStatus,
} from "./docs.copy";
import { CopyCodeButton } from "./CopyCodeButton";

const HEADER_LINKS = [
  { label: "Home", href: "/" },
  { label: "Call", href: "/call" },
  { label: "Judge", href: "/judge" },
  { label: "Ending", href: "/ending" },
  { label: "Docs", href: "/docs" },
] as const;

type ChipStatus = FailoverStatus | GapStatus;

function StatusChip({ label }: { label: ChipStatus }) {
  const tone =
    label === "IMPLEMENTED" || label === "OPEN"
      ? "border-obo-terracotta text-obo-terracotta-soft"
      : "border-obo-hairline-strong text-obo-slate-light";

  return (
    <span
      className={`inline-flex items-center border px-1.5 py-0.5 font-mono text-[8px] uppercase leading-none tracking-[0.08em] ${tone}`}
    >
      {label}
    </span>
  );
}

function SectionHeader({
  id,
  index,
  title,
  aside,
}: {
  id: string;
  index: string;
  title: string;
  aside?: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-obo-hairline px-4 py-3 sm:px-5">
      <h2
        id={`${id}-heading`}
        className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-obo-paper"
      >
        {index} // {title}
      </h2>
      {aside ? (
        <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-obo-slate-muted">
          {aside}
        </span>
      ) : null}
    </div>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className="mt-[0.55rem] inline-block h-1.5 w-1.5 shrink-0 bg-obo-terracotta"
      />
      <span>{children}</span>
    </li>
  );
}

export function SystemDocsView() {
  return (
    <div className="obo-hairline-grid min-h-screen bg-obo-obsidian text-obo-paper selection:bg-obo-terracotta/30 selection:text-obo-paper">
      <a
        href="#docs-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:border focus:border-obo-terracotta focus:bg-obo-obsidian focus:px-3 focus:py-2 focus:font-mono focus:text-[11px] focus:uppercase focus:tracking-[0.1em] focus:text-obo-paper focus:outline-2 focus:outline-offset-2 focus:outline-obo-terracotta"
      >
        Skip to documentation
      </a>

      <header className="sticky top-0 z-40 border-b border-obo-hairline bg-obo-obsidian/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-14 max-w-[1360px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-x border-obo-hairline px-2.5 py-2 sm:h-14 sm:flex-nowrap sm:px-6 sm:py-0 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/"
              aria-label="Off by One home"
              className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-obo-terracotta"
            >
              <OffByOneLogo
                variant="compact"
                theme="dark"
                size={24}
                interactive={false}
              />
            </a>
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.14em] text-obo-slate-muted xl:inline">
              {DOCS_META.headerLabel}
            </span>
          </div>

          <nav
            aria-label="Primary"
            className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-4"
          >
            {HEADER_LINKS.map((link) => {
              const current = link.href === "/docs";
              return (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={`inline-flex min-h-[32px] items-center border-b px-1 font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta ${
                    current
                      ? "border-obo-terracotta text-obo-terracotta-soft"
                      : "border-transparent text-obo-slate-light hover:text-obo-paper"
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1360px] flex-1 grid-cols-1 border-x border-obo-hairline lg:grid-cols-12">
        <aside className="min-w-0 border-b border-obo-hairline bg-obo-obsidian lg:col-span-3 lg:border-b-0 lg:border-r xl:col-span-2">
          <div className="lg:sticky lg:top-14 lg:max-h-[calc(100vh-3.5rem)] lg:overflow-y-auto">
            <nav aria-label="Documentation sections">
              <p className="px-4 pt-4 font-mono text-[8.5px] uppercase tracking-[0.16em] text-obo-slate-muted lg:px-5">
                Index
              </p>
              <ol className="mt-2 grid grid-cols-2 border-t border-obo-hairline lg:block lg:border-t-0">
                {DOCS_SECTIONS.map((section) => (
                  <li key={section.id} className="min-w-0">
                    <a
                      href={`#${section.id}`}
                      className="flex min-h-[42px] items-center border-b border-obo-hairline px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.07em] text-obo-slate-light transition-colors hover:bg-obo-panel hover:text-obo-paper focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-obo-terracotta lg:border-b-0 lg:border-l-2 lg:border-l-transparent lg:px-5 lg:hover:border-l-obo-terracotta"
                    >
                      <span className="mr-2 shrink-0 text-obo-terracotta-soft">
                        {section.index}
                      </span>
                      <span className="min-w-0 break-words">{section.label}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="m-3 border border-obo-hairline bg-obo-elevated p-3 font-mono sm:m-4 lg:mt-5">
              <p className="text-[8.5px] uppercase tracking-[0.16em] text-obo-slate-muted">
                Hard specs / current source
              </p>
              <dl className="mt-3 space-y-2.5">
                {HARD_SPECS.map((spec) => (
                  <div
                    key={spec.label}
                    className="border-b border-obo-hairline-soft pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <dt className="text-[8px] uppercase tracking-[0.12em] text-obo-slate-muted">
                      {spec.label}
                    </dt>
                    <dd className="mt-0.5 break-words text-[10px] leading-[1.5] text-obo-paper">
                      {spec.value}
                    </dd>
                    {spec.note ? (
                      <dd className="mt-1 break-words text-[8.5px] leading-[1.5] text-obo-slate-muted">
                        {spec.note}
                      </dd>
                    ) : null}
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </aside>

        <main
          id="docs-main"
          tabIndex={-1}
          className="min-w-0 p-4 sm:p-6 lg:col-span-9 lg:p-8 xl:col-span-10 xl:p-10"
        >
          <div className="border-b border-obo-hairline pb-7 sm:pb-8">
            <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-obo-slate-light">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 bg-obo-terracotta"
              />
              <span>{DOCS_META.eyebrow}</span>
            </div>

            <h1 className="mt-4 max-w-[20ch] break-words font-serif text-4xl font-normal leading-[1.06] tracking-[-0.02em] sm:text-5xl lg:text-[54px]">
              <span className="block text-obo-paper">{DOCS_META.headlineLine1}</span>
              <span className="block">
                {DOCS_META.headlineLine2Prefix}
                <em className="italic text-obo-terracotta">
                  {DOCS_META.headlineLine2Italic}
                </em>
              </span>
            </h1>

            <p className="mt-3 max-w-[760px] font-display text-[13px] leading-[1.7] text-obo-slate-light sm:text-base">
              {DOCS_META.subheadline}
            </p>

            <p className="mt-4 inline-flex border border-obo-hairline-strong bg-obo-panel px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-obo-slate-light">
              Static snapshot / no database or provider reads
            </p>
          </div>

          <section
            id="topology"
            aria-labelledby="topology-heading"
            className="mt-6 border border-obo-hairline bg-obo-elevated"
          >
            <SectionHeader
              id="topology"
              index="01"
              title="System topology and data flow"
              aside="Caller -> TwiML -> Relay -> LLM / SQLite"
            />
            <div className="p-4 sm:p-5">
              <img
                src="/assets/svg/docs-system-topology.svg"
                width={1080}
                height={220}
                alt="System topology diagram. A caller reaches POST /twiml/voice, which returns the disclosure pre-roll and a ringback before Twilio Conversation Relay opens a WebSocket to the relay. The relay splits into a real-time LLM and TTS stream and an async memory extractor that writes the SQLite WAL graph. Annotations in the image are design targets, not measurements."
                className="block h-auto w-full border border-obo-hairline-soft"
              />
              <p className="mt-3 font-mono text-[8.5px] uppercase leading-[1.8] tracking-[0.06em] text-obo-slate-muted">
                Diagram annotations are design targets, not measurements. The
                implemented context cap is 7,200 characters (about 1,800 tokens),
                and first-audio latency is not measured. Sections 04 and 05 give
                the fallback rules and the trim order.
              </p>

              <h3 className="mt-6 border-b border-obo-hairline pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-obo-paper">
                Route inventory
              </h3>
              <p className="mt-2 max-w-[760px] font-display text-[13px] leading-[1.7] text-obo-slate-light">
                Pages, TwiML webhooks, and JSON endpoints in this repository's
                route tree. None of them is required to render this static page.
              </p>

              <div className="mt-4 space-y-5">
                {ROUTE_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-obo-slate-muted">
                      {group.label}
                    </p>
                    <ul className="mt-1 border-t border-obo-hairline">
                      {group.rows.map((route) => (
                        <li
                          key={`${route.method}-${route.path}`}
                          className="grid grid-cols-1 gap-1.5 border-b border-obo-hairline px-1 py-3 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-3"
                        >
                          <span className="inline-flex h-fit w-fit border border-obo-hairline-strong px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.06em] text-obo-terracotta-soft">
                            {route.method}
                          </span>
                          <div className="min-w-0">
                            <p className="break-all font-mono text-[10.5px] leading-[1.5] text-obo-paper">
                              {route.path}
                            </p>
                            <p className="mt-1 font-display text-[12.5px] leading-[1.65] text-obo-slate-light">
                              {route.description}
                            </p>
                            {route.note ? (
                              <p className="mt-1 break-words font-mono text-[9px] leading-[1.6] text-obo-slate-muted">
                                {route.note}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section
            id="twiml"
            aria-labelledby="twiml-heading"
            className="mt-6 border border-obo-hairline bg-obo-elevated"
          >
            <SectionHeader
              id="twiml"
              index="02"
              title="TwiML pre-roll and handoff"
              aside="POST + GET /twiml/voice"
            />
            <div className="p-4 sm:p-5">
              <p
                id="twiml-template-label"
                className="inline-flex border border-obo-terracotta px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-obo-terracotta-soft"
              >
                Template, values come from env and session config
              </p>

              <figure className="mt-3 border border-obo-hairline bg-obo-obsidian">
                <figcaption className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-obo-hairline bg-obo-panel px-3 py-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="min-w-0 break-all font-mono text-[9.5px] leading-[1.4] tracking-[0.05em] text-obo-paper">
                      {TWIML_SAMPLE_META.fileName}
                    </span>
                    <span className="inline-flex shrink-0 border border-obo-hairline-strong px-1.5 py-0.5 font-mono text-[8px] uppercase leading-none tracking-[0.1em] text-obo-slate-light">
                      {TWIML_SAMPLE_META.language}
                    </span>
                  </div>
                  <CopyCodeButton
                    code={TWIML_TEMPLATE}
                    blockName={TWIML_SAMPLE_META.fileName}
                  />
                </figcaption>

                <pre
                  tabIndex={0}
                  aria-labelledby="twiml-template-label"
                  className="obo-scroll w-full max-w-full overflow-x-auto bg-obo-obsidian p-3 font-mono text-[10px] leading-[1.75] text-obo-terracotta-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-obo-terracotta sm:p-4 sm:text-[10.5px]"
                >
                  <code>{TWIML_TEMPLATE}</code>
                </pre>
              </figure>

              <ul className="mt-3 flex flex-wrap gap-1.5">
                {TEMPLATE_LABELS.map((label) => (
                  <li
                    key={label}
                    className="border border-obo-hairline-strong bg-obo-panel px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.04em] text-obo-slate-light"
                  >
                    {label}
                  </li>
                ))}
              </ul>

              <ul className="mt-4 space-y-2.5 font-display text-[12.5px] leading-[1.7] text-obo-slate-light">
                <Bullet>
                  SESSION_KEY resolves from the session query value first, then
                  From in the query or form body, then client:web_fallback. It is
                  sliced to 200 characters before use.
                </Bullet>
                <Bullet>
                  TTS_PROVIDER resolves from config ttsProvider or
                  twilio.ttsProvider, then the session active config, then the
                  string ElevenLabs.
                </Bullet>
                <Bullet>
                  MIRA_VOICE_ID resolves from twilio.voiceId, twilioVoiceId,
                  voiceId, or twilio.voice. The route fallback is
                  Polly.Matthew-Neural.
                </Bullet>
                <Bullet>
                  The route appends <code className="font-mono text-obo-paper">{"&tier="}</code>{" "}
                  to the relay URL, then XML-escapes the ampersand. It chooses ? or{" "}
                  {"&"} based on whether RELAY_WS_URL already has a query string.
                  The serialized attribute therefore contains{" "}
                  <code className="font-mono text-obo-paper">{"&amp;tier="}</code>.
                </Bullet>
                <Bullet>
                  dtmfDetection is the literal string false. The disclosure Say
                  has no fixed timer; its duration is whatever the voice renders
                  before Connect.
                </Bullet>
                <Bullet>
                  The ringback path is the bundled static asset
                  /audio/ringback-cc0.mp3. No deployed domain is shown here
                  because the host comes from PUBLIC_BASE_URL.
                </Bullet>
              </ul>
            </div>
          </section>

          <section
            id="schema"
            aria-labelledby="schema-heading"
            className="mt-6 border border-obo-hairline bg-obo-elevated"
          >
            <SectionHeader
              id="schema"
              index="03"
              title="SQLite WAL schema"
              aside="6 tables / foreign keys ON"
            />
            <div className="p-4 sm:p-5">
              <p className="max-w-[760px] font-display text-[13px] leading-[1.7] text-obo-slate-light">
                The runtime DDL in src/lib/schema.ts enables WAL and foreign keys.
                Column names below match that file. There is no TTL column in any
                table.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {SCHEMA_TABLES.map((table) => (
                  <article
                    key={table.name}
                    className="min-w-0 border border-obo-hairline bg-obo-panel"
                  >
                    <h3 className="border-b border-obo-hairline px-3 py-2 font-mono text-[10.5px] font-semibold text-obo-paper">
                      * {table.name}
                    </h3>
                    <p className="border-b border-obo-hairline-soft px-3 py-2 font-display text-[11.5px] leading-[1.6] text-obo-slate-light">
                      {table.role}
                    </p>
                    <ul className="px-3 py-1">
                      {table.columns.map((column) => (
                        <li
                          key={column.name}
                          className="grid grid-cols-1 gap-x-2 gap-y-0.5 border-b border-obo-hairline-soft py-1.5 last:border-b-0 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
                        >
                          <code className="break-words font-mono text-[9.5px] leading-[1.5] text-obo-paper">
                            {column.name}
                          </code>
                          <span className="break-words font-mono text-[8px] uppercase leading-[1.55] tracking-[0.03em] text-obo-slate-muted">
                            {column.type}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="border-t border-obo-hairline-soft px-3 py-2 font-mono text-[8.5px] leading-[1.65] text-obo-slate-muted">
                      {table.note}
                    </p>
                  </article>
                ))}
              </div>

              <p className="mt-4 border-l-2 border-obo-terracotta bg-obo-panel px-3 py-2.5 font-display text-[12.5px] leading-[1.7] text-obo-slate-light">
                The 30-day TTL is a purge policy on turns.created_at and
                judge_events.created_at, not a schema column. See section 06 for
                what the purge actually deletes.
              </p>
            </div>
          </section>

          <section
            id="failover"
            aria-labelledby="failover-heading"
            className="mt-6 border border-obo-hairline bg-obo-elevated"
          >
            <SectionHeader
              id="failover"
              index="04"
              title="Provider failover matrix"
              aside="Fail before the first token"
            />
            <div className="p-4 sm:p-5">
              <div
                className="obo-scroll overflow-x-auto border border-obo-hairline"
                tabIndex={0}
                role="region"
                aria-label="Provider failover matrix"
              >
                <table className="w-full min-w-[780px] border-collapse text-left">
                  <caption className="sr-only">
                    LLM and TTS provider fallback rules, triggers, and
                    implementation status.
                  </caption>
                  <thead className="bg-obo-panel">
                    <tr className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-obo-slate-muted">
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Layer
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Primary
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Fallback
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Trigger
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {FAILOVER_ROWS.map((row) => (
                      <tr
                        key={row.layer}
                        className="align-top text-[12px] leading-[1.6] text-obo-slate-light"
                      >
                        <th
                          scope="row"
                          className="border-b border-obo-hairline px-3 py-3 font-mono text-[9.5px] uppercase tracking-[0.04em] text-obo-paper"
                        >
                          {row.layer}
                        </th>
                        <td className="border-b border-obo-hairline px-3 py-3">
                          {row.primary}
                        </td>
                        <td className="border-b border-obo-hairline px-3 py-3">
                          <strong className="font-medium text-obo-terracotta-soft">
                            {row.fallback}
                          </strong>
                        </td>
                        <td className="border-b border-obo-hairline px-3 py-3 text-[11.5px]">
                          {row.trigger}
                        </td>
                        <td className="border-b border-obo-hairline px-3 py-3">
                          <span className="flex flex-wrap gap-1">
                            {row.status.map((status) => (
                              <StatusChip key={status} label={status} />
                            ))}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="mt-4 space-y-2.5 font-display text-[12.5px] leading-[1.7] text-obo-slate-light">
                <Bullet>
                  The LLM fallback happens only before audio starts. Once a token
                  has been yielded, the code does not restart the reply on a
                  second provider.
                </Bullet>
                <Bullet>
                  The TTFT guard is set in src/server/llm.ts: 2,000 ms after the
                  request starts, the AbortController fires. An HTTP error or an
                  empty stream is also a fallback trigger. GEMINI_MODEL and
                  OPENAI_MODEL can override the default model names.
                </Bullet>
                <Bullet>
                  The mock provider is a real, deterministic in-character line.
                  It is the last resort when no LLM key is available.
                </Bullet>
                <Bullet>
                  /twiml/after is reached when the Twilio Connect action fires. It
                  returns ttsProvider Google, a fallback WebSocket URL with
                  fallback=1, and the default voice Google.en-US-Neural2-F. It is
                  not a mid-stream hot swap.
                </Bullet>
                <Bullet>
                  TTS quota failover is manual: set TTS_PROVIDER=Google in the
                  hosting secrets and restart. There is no automatic quota
                  detector in the code.
                </Bullet>
              </ul>

              <h3
                id="rate-limits"
                className="mt-6 border-b border-obo-hairline pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-obo-paper"
              >
                Outbound call rate limits
              </h3>
              <div
                className="obo-scroll mt-3 overflow-x-auto border border-obo-hairline"
                tabIndex={0}
                role="region"
                aria-label="Outbound call rate limits table"
              >
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <caption className="sr-only">
                    Persisted outbound callback rate limits and their scope.
                  </caption>
                  <thead className="bg-obo-panel">
                    <tr className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-obo-slate-muted">
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Scope
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Limit
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Condition
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {RATE_LIMIT_ROWS.map((row) => (
                      <tr
                        key={row.scope}
                        className="align-top text-[12px] leading-[1.6] text-obo-slate-light"
                      >
                        <th
                          scope="row"
                          className="border-b border-obo-hairline px-3 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.04em] text-obo-paper"
                        >
                          {row.scope}
                        </th>
                        <td className="border-b border-obo-hairline px-3 py-2.5 font-mono text-[11px] text-obo-terracotta-soft">
                          {row.limit}
                        </td>
                        <td className="border-b border-obo-hairline px-3 py-2.5 text-[11.5px]">
                          {row.note}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="mt-4 space-y-2.5 font-display text-[12.5px] leading-[1.7] text-obo-slate-light">
                <Bullet>
                  When JUDGE_PIN is set, any callback request must match the
                  x-judge-pin header. PSTN mode additionally returns 403
                  pin_not_configured when JUDGE_PIN is empty; a missing or wrong
                  PIN returns 401. A verified PIN unlocks the 1 per 60 seconds
                  window.
                </Bullet>
                <Bullet>
                  Limits live in the outbound_calls table, so they survive a
                  restart. The route inserts a reservation before the Twilio call
                  and deletes it if Twilio rejects the request.
                </Bullet>
                <Bullet>
                  There is no global 50 calls/day cap in src/lib/rate-limit.ts.
                  The implemented total is 20 outbound callbacks per day across
                  browser and PSTN.
                </Bullet>
              </ul>
            </div>
          </section>

          <section
            id="budget"
            aria-labelledby="budget-heading"
            className="mt-6 border border-obo-hairline bg-obo-elevated"
          >
            <SectionHeader
              id="budget"
              index="05"
              title="Context injection budget"
              aside="MAX_PROMPT_CHARS = 7200"
            />
            <div className="p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-px border border-obo-hairline bg-obo-hairline sm:grid-cols-3">
                <div className="bg-obo-obsidian p-4">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-obo-slate-muted">
                    MAX_PROMPT_CHARS
                  </p>
                  <p className="mt-1 font-serif text-4xl leading-none text-obo-paper">
                    7,200
                  </p>
                  <p className="mt-1 font-mono text-[8.5px] uppercase leading-[1.6] text-obo-slate-muted">
                    characters
                  </p>
                </div>
                <div className="bg-obo-obsidian p-4">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-obo-slate-muted">
                    Approximate tokens
                  </p>
                  <p className="mt-1 font-serif text-4xl leading-none text-obo-terracotta-soft">
                    ~1,800
                  </p>
                  <p className="mt-1 font-mono text-[8.5px] uppercase leading-[1.6] text-obo-slate-muted">
                    at 4 chars per token
                  </p>
                </div>
                <div className="bg-obo-obsidian p-4">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-obo-slate-muted">
                    Turn window
                  </p>
                  <p className="mt-1 font-serif text-4xl leading-none text-obo-paper">
                    12
                  </p>
                  <p className="mt-1 font-mono text-[8.5px] uppercase leading-[1.6] text-obo-slate-muted">
                    last turns / minimum 4
                  </p>
                </div>
              </div>

              <p className="mt-4 max-w-[800px] font-display text-[13px] leading-[1.7] text-obo-slate-light">
                The cap is approximate when described in tokens and exact when
                enforced in characters. buildSystemPrompt assembles the full
                prompt, then trims until prompt.length is at or below 7,200. It
                never counts tokens directly.
              </p>

              <h3 className="mt-6 border-b border-obo-hairline pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-obo-paper">
                Planning split / illustrative only
              </h3>
              <dl className="mt-1 border-t border-obo-hairline">
                {BUDGET_SEGMENTS.map((segment) => (
                  <div
                    key={segment.segment}
                    className="grid grid-cols-1 gap-1 border-b border-obo-hairline px-1 py-3 sm:grid-cols-[minmax(0,1fr)_5rem] sm:gap-x-3 sm:gap-y-1"
                  >
                    <dt className="font-display text-[12.5px] font-medium text-obo-paper">
                      {segment.segment}
                    </dt>
                    <dd className="font-mono text-[10px] text-obo-terracotta-soft sm:text-right">
                      {segment.planning}
                    </dd>
                    <dd className="font-display text-[11.5px] leading-[1.65] text-obo-slate-light sm:col-span-2">
                      {segment.detail}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 border-l-2 border-obo-terracotta bg-obo-panel px-3 py-2.5 font-display text-[12.5px] leading-[1.7] text-obo-slate-light">
                These four numbers add up to roughly 1,800 tokens, but they are a
                planning model. The code does not reserve or enforce a per-segment
                token cap. The only enforced length value is the 7,200 character
                total; the 12-turn window and 4-turn floor are separate limits.
              </p>

              <h3 className="mt-6 border-b border-obo-hairline pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-obo-paper">
                Trim order in buildSystemPrompt
              </h3>
              <ol className="mt-1 border-t border-obo-hairline">
                {BUDGET_TRIM_STEPS.map((step, index) => (
                  <li
                    key={step}
                    className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2 border-b border-obo-hairline py-2.5"
                  >
                    <span className="font-mono text-[9px] text-obo-terracotta-soft">
                      {`0${index + 1}`}
                    </span>
                    <span className="font-display text-[12.5px] leading-[1.65] text-obo-slate-light">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section
            id="privacy"
            aria-labelledby="privacy-heading"
            className="mt-6 border border-obo-hairline bg-obo-elevated"
          >
            <SectionHeader
              id="privacy"
              index="06"
              title="Privacy and retention"
              aside="No caller audio / 30-day text policy"
            />
            <div className="p-4 sm:p-5">
              <ul className="space-y-3 border-l-2 border-obo-terracotta/60 pl-4 font-display text-[12.5px] leading-[1.7] text-obo-slate-light">
                {PRIVACY_RULES.map((rule) => (
                  <Bullet key={rule}>{rule}</Bullet>
                ))}
              </ul>

              <h3 className="mt-6 border-b border-obo-hairline pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-obo-paper">
                Retention policy
              </h3>
              <div
                className="obo-scroll mt-3 overflow-x-auto border border-obo-hairline"
                tabIndex={0}
                role="region"
                aria-label="Retention policy table"
              >
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <caption className="sr-only">
                    Table retention defaults and what the purge script removes.
                  </caption>
                  <thead className="bg-obo-panel">
                    <tr className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-obo-slate-muted">
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Table
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Default
                      </th>
                      <th scope="col" className="border-b border-obo-hairline px-3 py-2.5 font-medium">
                        Purge behavior
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {RETENTION_ROWS.map((row) => (
                      <tr
                        key={row.table}
                        className="text-[12px] leading-[1.6] text-obo-slate-light"
                      >
                        <th
                          scope="row"
                          className="border-b border-obo-hairline px-3 py-2.5 font-mono text-[9.5px] text-obo-paper"
                        >
                          {row.table}
                        </th>
                        <td className="border-b border-obo-hairline px-3 py-2.5 font-mono text-[10px] text-obo-terracotta-soft">
                          {row.behavior}
                        </td>
                        <td className="border-b border-obo-hairline px-3 py-2.5 text-[11.5px]">
                          {row.purge}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="mt-4 border-l-2 border-obo-terracotta bg-obo-panel px-3 py-2.5 font-display text-[12.5px] leading-[1.7] text-obo-slate-light">
                The honest phrasing is "30 days only when the purge runs."
                Manual purge script, schedule unverified. A dry run is available
                with npx tsx scripts/purge-old-data.ts --dry-run.
              </p>
            </div>
          </section>

          <section
            id="gaps"
            aria-labelledby="gaps-heading"
            className="mt-6 border border-obo-hairline bg-obo-elevated"
          >
            <SectionHeader
              id="gaps"
              index="07"
              title="Known gaps and what this page does not claim"
              aside={`${KNOWN_GAPS.length} items`}
            />
            <div className="p-4 sm:p-5">
              <ol className="border-t border-obo-hairline">
                {KNOWN_GAPS.map((gap, index) => (
                  <li
                    key={gap.title}
                    className="grid grid-cols-1 gap-2 border-b border-obo-hairline px-1 py-3.5 sm:grid-cols-[2.5rem_minmax(0,1fr)] sm:gap-3"
                  >
                    <span className="font-mono text-[9px] text-obo-terracotta-soft">
                      {`0${index + 1}`}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-[13px] font-semibold text-obo-paper">
                          {gap.title}
                        </h3>
                        <StatusChip label={gap.status} />
                      </div>
                      <p className="mt-1 font-display text-[12px] leading-[1.65] text-obo-slate-light">
                        {gap.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </main>
      </div>

      <footer className="border-t border-obo-hairline bg-obo-surface-1">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-x border-obo-hairline px-3 py-3 font-mono text-[8.5px] uppercase tracking-[0.08em] text-obo-slate-muted sm:px-6">
          {FOOTER_CLAIMS.map((claim) => (
            <span key={claim}>{claim}</span>
          ))}
        </div>
      </footer>
    </div>
  );
}

export default SystemDocsView;
