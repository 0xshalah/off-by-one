import data from "@/content/offbyone-landing.en.json";

const SECTION = data.judgeView;
const SAMPLE = SECTION.sampleSession;

const PROOF_POINTS = [
  {
    label: "Fast path",
    body: "Replies stream from Gemini 2.5 Flash on the low-latency path. GPT-4o-mini and Neural2 failover stay armed.",
  },
  {
    label: "Async extraction",
    body: "Typed person, place, promise, contradiction and object nodes are extracted between turns, never blocking the voice stream.",
  },
  {
    label: "SQLite WAL graph",
    body: "Each session writes to an isolated SQLite memory graph in WAL mode, scoped to a local browser UUID or an E.164 number.",
  },
  {
    label: "Deterministic gates",
    body: "Chapter transitions pass server-side rules: caller_name, fact_count, opinion_captured, calmed or escalated, ending_delivered.",
  },
  {
    label: "Telemetry",
    body: "p50 and p95 turn-around latency are recorded per session so real-time performance is measurable, not assumed.",
  },
] as const;

export function ProofSection() {
  return (
    <section
      id="proof"
      aria-labelledby="proof-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="border-b border-[#262C33] px-4 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
          <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A6B0B9]">
            <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
            05 / Proof
          </p>
          <h2
            id="proof-heading"
            className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
          >
            <span className="block">{SECTION.headlineLine1}</span>
            <span className="block">
              {SECTION.headlineLine2Prefix}
              <em className="italic text-[#C85A32]">{SECTION.headlineLine2Italic}</em>
            </span>
          </h2>
          <p className="mt-4 max-w-[68ch] font-display text-[15px] leading-[1.7] text-[#B8C1CA] sm:text-base">
            {SECTION.subheadline}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="border-b border-[#262C33] p-4 sm:p-6 lg:col-span-7 lg:border-b-0 lg:border-r lg:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[#262C33] bg-[#13171B] px-3 py-2.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#E8845E]">
                Sample readout / static design sample
              </span>
              <span className="font-mono text-[9px] tracking-[0.04em] text-[#7C8792]">
                {SAMPLE.sessionId}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-px border-x border-b border-[#262C33] bg-[#262C33]">
              <div className="bg-[#111417] p-3">
                <dt className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Chapter
                </dt>
                <dd className="mt-1 font-mono text-[11px] text-[#EFECE6]">{SAMPLE.chapter}</dd>
              </div>
              <div className="bg-[#111417] p-3">
                <dt className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Trust
                </dt>
                <dd className="mt-1 font-mono text-[11px] text-[#EFECE6]">{SAMPLE.trust}</dd>
              </div>
              <div className="bg-[#111417] p-3">
                <dt className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Memory nodes
                </dt>
                <dd className="mt-1 font-mono text-[11px] text-[#EFECE6]">
                  {SAMPLE.nodesCount}
                </dd>
              </div>
              <div className="bg-[#111417] p-3">
                <dt className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Isolation
                </dt>
                <dd className="mt-1 font-mono text-[11px] text-[#EFECE6]">
                  {SAMPLE.isolation}
                </dd>
              </div>
            </dl>

            <div className="border-x border-b border-[#262C33] px-3 py-2.5">
              <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#7C8792]">
                WAL memory graph / sample nodes
              </p>
              <p className="mt-1 font-mono text-[9.5px] leading-[1.8] text-[#B8C1CA]">
                person:Mira | place:kitchen | object:box_04 | promise:redial |
                contradiction:probate
              </p>
            </div>

            <ol className="border-x border-b border-[#262C33]">
              {SAMPLE.gates.map((gate) => (
                <li
                  key={gate.id}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-[#262C33] px-3 py-2.5 last:border-b-0"
                >
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#7C8792]">
                    {gate.id}
                  </span>
                  <code className="min-w-0 font-mono text-[10.5px] text-[#EFECE6] sm:text-[11px]">
                    {gate.rule}
                  </code>
                  <span
                    className={`font-mono text-[8.5px] uppercase tracking-[0.1em] ${
                      gate.status === "PASSED"
                        ? "text-[#E8845E]"
                        : gate.status === "PENDING"
                          ? "text-[#D6D1C7]"
                          : "text-[#7C8792]"
                    }`}
                  >
                    {gate.status}
                  </span>
                </li>
              ))}
            </ol>

            <div className="grid grid-cols-1 gap-px border-x border-b border-[#262C33] bg-[#262C33] sm:grid-cols-2">
              {SAMPLE.metrics.slice(0, 4).map((metric) => (
                <div key={metric.label} className="bg-[#111417] p-3">
                  <p className="font-mono text-[8px] uppercase leading-[1.5] tracking-[0.1em] text-[#7C8792]">
                    {metric.label}
                  </p>
                  <div className="mt-1.5 flex items-end justify-between gap-2">
                    <span className="font-mono text-[15px] text-[#EFECE6]">{metric.value}</span>
                    <span className="flex gap-[2px]" aria-hidden="true">
                      {Array.from({ length: 12 }, (_, index) => (
                        <span
                          key={index}
                          className={`block h-2 w-[3px] ${
                            index < metric.bars ? "bg-[#C85A32]" : "bg-[#262C33]"
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-3 border border-[#2E363E] bg-[#13171B] px-3 py-2.5 font-mono text-[9px] uppercase leading-[1.8] tracking-[0.08em] text-[#A6B0B9]">
              Design sample. The readout above is static illustration, not a live session.
              Live gates, events and telemetry open in Judge View.
            </p>
          </div>

          <div className="p-4 sm:p-6 lg:col-span-5 lg:p-8">
            <div className="flex items-center justify-between gap-3 border-b border-[#262C33] pb-3">
              <h3 className="font-display text-base font-semibold text-[#EFECE6]">
                What is actually running
              </h3>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792]">
                Track 2
              </span>
            </div>

            <ul className="mt-1">
              {PROOF_POINTS.map((point, index) => (
                <li
                  key={point.label}
                  className="grid grid-cols-[auto_1fr] gap-3 border-b border-[#262C33] py-4"
                >
                  <span className="pt-0.5 font-mono text-[9px] text-[#E8845E]">
                    {`0${index + 1}`}
                  </span>
                  <div>
                    <h4 className="font-display text-sm font-semibold text-[#EFECE6]">
                      {point.label}
                    </h4>
                    <p className="mt-1 font-display text-[13px] leading-[1.7] text-[#B8C1CA]">
                      {point.body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <a
              href="/judge"
              className="mt-5 inline-flex min-h-[42px] w-full items-center justify-between border border-[#C85A32] px-4 font-mono text-[10px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:bg-[#C85A32]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              Open Judge View
              <span aria-hidden="true">-&gt;</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ProofSection;
