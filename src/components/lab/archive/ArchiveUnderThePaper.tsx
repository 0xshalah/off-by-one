import landing from "@/content/offbyone-landing.en.json";

const NODES = [
  { x: 12, y: 32, type: "Person", value: "Mira" },
  { x: 202, y: 32, type: "Place", value: "The house" },
  { x: 12, y: 136, type: "Object", value: "Tide chart" },
  { x: 202, y: 136, type: "Fact", value: "Page eleven" },
  { x: 12, y: 240, type: "Object", value: "Mailbox name" },
  { x: 202, y: 240, type: "Promise", value: "Call back" },
];

const GATES = [
  { id: "01", rule: "caller_name != null", note: "Unlocks Call 02" },
  { id: "02", rule: "fact_count >= 1", note: "Unlocks Call 03" },
  { id: "03", rule: "opinion_captured == true", note: "Unlocks Call 04" },
  { id: "04", rule: "calmed || escalated", note: "Unlocks Call 05" },
  { id: "05", rule: "ending_delivered == true", note: "Delivers the ending" },
];

const STATS = [
  { label: "Voice", value: "Streamed live" },
  { label: "Extraction", value: "Async, out of turn" },
  { label: "Memory", value: "Typed nodes, SQLite WAL" },
  { label: "Retention", value: "No audio. Text 30 days." },
];

const OBJECTS =
  "Objects that matter / Tide chart, inside the desk / Page eleven / Mailbox name / Buyer's letter / Cannery foghorn at midnight";

/**
 * Archive variant proof section.
 * A printed figure of the typed memory graph beside the deterministic gates,
 * both labelled as design samples. No dark dashboard surfaces, no live data.
 */
export function ArchiveUnderThePaper() {
  const stack = landing.howItWorks.stackFooter.stack;

  return (
    <section
      id="proof"
      aria-labelledby="proof-heading"
      className="border-t border-[#D6D1C7] bg-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col gap-5 border-b border-[#111417] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B24822]">
              04 / Under the paper
            </p>
            <h2
              id="proof-heading"
              className="mt-3 max-w-[20ch] font-serif text-[clamp(2.1rem,4.4vw,3.4rem)] leading-[0.98] tracking-[-0.02em] text-[#111417]"
            >
              What remembers. What decides.
            </h2>
          </div>
          <p className="max-w-[36rem] font-display text-[14px] leading-[1.7] text-[#55616D]">
            The voice is the surface. Under it, an async pipeline extracts typed
            nodes into SQLite WAL, and deterministic gates decide which chapter
            opens next. The figures below are design samples, not live
            telemetry.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-7">
            <div className="border border-[#D6D1C7]">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#D6D1C7] px-4 py-2.5">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#111417]">
                  Fig. 01 / Typed memory graph
                </h3>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#B24822]">
                  Design sample
                </p>
              </div>

              <div className="p-4 sm:p-6">
                <p className="font-mono text-[9px] uppercase leading-[1.7] tracking-[0.12em] text-[#55616D]">
                  Streamed voice -&gt; async extraction -&gt; typed nodes
                </p>

                <svg
                  role="img"
                  aria-label="Design sample of a typed memory graph: person Mira, place the house, object the tide chart, fact page eleven, object the mailbox name, and promise to call back, linked by thin hairlines inside SQLite WAL"
                  viewBox="0 0 380 320"
                  className="mx-auto mt-4 block h-auto w-full max-w-[500px]"
                >
                  <g stroke="#D6D1C7" strokeWidth="1">
                    <line x1="178" y1="59" x2="202" y2="59" />
                    <line x1="178" y1="163" x2="202" y2="163" />
                    <line x1="178" y1="267" x2="202" y2="267" />
                    <line x1="95" y1="86" x2="95" y2="136" />
                    <line x1="95" y1="190" x2="95" y2="240" />
                    <line x1="285" y1="86" x2="285" y2="136" />
                    <line x1="285" y1="190" x2="285" y2="240" />
                  </g>

                  <g fill="#B24822">
                    <rect x="188" y="57" width="4" height="4" />
                    <rect x="188" y="161" width="4" height="4" />
                    <rect x="188" y="265" width="4" height="4" />
                    <rect x="93" y="109" width="4" height="4" />
                    <rect x="93" y="213" width="4" height="4" />
                    <rect x="283" y="109" width="4" height="4" />
                    <rect x="283" y="213" width="4" height="4" />
                  </g>

                  {NODES.map((node) => (
                    <g key={`${node.type}-${node.value}`}>
                      <rect
                        x={node.x}
                        y={node.y}
                        width="166"
                        height="54"
                        fill="#EFECE6"
                        stroke="#D6D1C7"
                        strokeWidth="1"
                      />
                      <rect
                        x={node.x + 10}
                        y={node.y + 10}
                        width="4"
                        height="4"
                        fill="#B24822"
                      />
                      <text
                        x={node.x + 22}
                        y={node.y + 19}
                        fontFamily="var(--font-mono), monospace"
                        fontSize="10"
                        letterSpacing="0.08em"
                        fill="#55616D"
                      >
                        {node.type.toUpperCase()}
                      </text>
                      <text
                        x={node.x + 12}
                        y={node.y + 40}
                        fontFamily="var(--font-display), sans-serif"
                        fontSize="15"
                        fontWeight="500"
                        fill="#111417"
                      >
                        {node.value}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <p className="border-t border-[#D6D1C7] px-4 py-2.5 font-mono text-[9px] uppercase leading-[1.7] tracking-[0.1em] text-[#55616D]">
                SQLite (WAL) / Nodes: person, place, object, fact, promise,
                contradiction
              </p>
            </div>

            <p className="mt-4 font-mono text-[9px] uppercase leading-[1.8] tracking-[0.1em] text-[#55616D]">
              {OBJECTS}
            </p>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <div className="border border-[#111417] bg-[#EFECE6]">
              <div className="h-[3px] bg-[#111417]" aria-hidden="true" />

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#D6D1C7] px-4 py-3">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#111417]">
                  Fig. 02 / Deterministic gates
                </h3>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#B24822]">
                  Design sample
                </p>
              </div>

              <ol className="list-none">
                {GATES.map((gate) => (
                  <li
                    key={gate.id}
                    className="grid grid-cols-[2rem_1fr] gap-3 border-b border-[#D6D1C7] px-4 py-3 last:border-b-0"
                  >
                    <span className="pt-0.5 font-mono text-[9px] tracking-[0.08em] text-[#B24822]">
                      G{gate.id}
                    </span>
                    <span>
                      <code className="block break-words font-mono text-[10.5px] leading-[1.5] text-[#111417]">
                        {gate.rule}
                      </code>
                      <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.1em] text-[#55616D]">
                        {gate.note}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>

              <p className="border-t border-[#111417] px-4 py-4 font-display text-[13px] leading-[1.7] text-[#55616D]">
                Server-side, evaluated in order. The model never picks an
                ending. Gates read the state; trust and recalled facts choose
                the branch.
              </p>
            </div>
          </div>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-px border border-[#D6D1C7] bg-[#D6D1C7] sm:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label} className="bg-[#EFECE6] p-3.5">
              <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#B24822]">
                {stat.label}
              </dt>
              <dd className="mt-1.5 font-display text-[13px] leading-tight text-[#111417]">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-4 font-mono text-[9px] uppercase leading-[1.8] tracking-[0.1em] text-[#55616D]">
          {stack}
        </p>
      </div>
    </section>
  );
}

export default ArchiveUnderThePaper;
