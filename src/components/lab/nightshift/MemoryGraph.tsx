import { StatusSquare } from "./ConsolePrimitives";

const LEGEND = [
  { label: "Person", value: "Mira Halvorsen", color: "#D6D1C7" },
  { label: "Place", value: "Coastal house", color: "#B8C1CA" },
  { label: "Object", value: "Box #04", color: "#A6B0B9" },
  { label: "Promise", value: "I will call back", color: "#E8845E" },
  { label: "Contradiction", value: "Wrong number, redialed", color: "#C85A32" },
] as const;

const LABEL_FONT = {
  fontFamily: "var(--font-mono, ui-monospace, monospace)",
};

/**
 * Sample memory graph: typed nodes as squares, 1px edges, no glowing nodes.
 * The graph is a static illustration of the extraction schema, not live data.
 */
export function MemoryGraph() {
  return (
    <section
      id="memory"
      aria-labelledby="memory-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-6 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              04 // Memory graph // SQLite WAL
            </p>
            <h2
              id="memory-heading"
              className="mt-2 font-serif text-3xl leading-tight tracking-[-0.01em] text-[#EFECE6] sm:text-4xl"
            >
              What she keeps.
            </h2>
          </div>
          <p className="max-w-[480px] font-display text-sm leading-relaxed text-[#A6B0B9]">
            An asynchronous sidecar extracts typed nodes while the voice stream
            keeps moving. Recall is bounded to a 1,800 token budget.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 lg:border-r lg:border-[#262C33]">
            <div className="flex items-center justify-between gap-2 border-b border-[#262C33] bg-[#13171B] px-4 py-2.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#EFECE6]">
                Node graph / 5 typed records
              </span>
              <span className="inline-flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8792]">
                <StatusSquare tone="passed" />
                Sample
              </span>
            </div>

            <div className="bg-[#13171B] p-3 sm:p-4">
              <svg
                viewBox="0 0 360 280"
                role="img"
                aria-labelledby="memory-graph-title memory-graph-desc"
                className="mx-auto block h-auto w-full max-w-[640px]"
              >
                <title id="memory-graph-title">
                  Sample memory graph with five typed nodes
                </title>
                <desc id="memory-graph-desc">
                  Mira Halvorsen is a person node linked to Box 04, an object
                  node, and to a promise to call back. The coastal house, a
                  place node, is linked to a contradiction: the first call was a
                  wrong number, but the redial was deliberate.
                </desc>

                {/* Connectors */}
                <g
                  fill="none"
                  stroke="#3C4650"
                  strokeWidth="1"
                  strokeLinecap="square"
                >
                  <path d="M29 34.5 H234 V30.5 H240" />
                  <path d="M244.5 35 V108.5 H258" />
                  <path d="M20 34.5 H12 V150.5 H20" />
                  <path d="M29 150.5 H110 V220.5 H136" />
                  <path
                    d="M262.5 113 V186 H145.5 V216"
                    strokeDasharray="3 3"
                  />
                </g>

                {/* Corner junctions */}
                <g fill="#3C4650">
                  <rect x="10" y="32.5" width="4" height="4" />
                  <rect x="108" y="148.5" width="4" height="4" />
                  <rect x="143.5" y="184" width="4" height="4" />
                  <rect x="232" y="28.5" width="4" height="4" />
                </g>

                {/* Person */}
                <rect x="20" y="30" width="9" height="9" fill="#D6D1C7" />
                <text
                  x="36"
                  y="28"
                  style={LABEL_FONT}
                  fontSize="8"
                  letterSpacing="1.2"
                  fill="#7C8792"
                >
                  PERSON
                </text>
                <text
                  x="36"
                  y="41"
                  style={LABEL_FONT}
                  fontSize="10.5"
                  fill="#EFECE6"
                >
                  MIRA HALVORSEN
                </text>

                {/* Object */}
                <rect x="240" y="26" width="9" height="9" fill="#A6B0B9" />
                <text
                  x="256"
                  y="24"
                  style={LABEL_FONT}
                  fontSize="8"
                  letterSpacing="1.2"
                  fill="#7C8792"
                >
                  OBJECT
                </text>
                <text
                  x="256"
                  y="37"
                  style={LABEL_FONT}
                  fontSize="10.5"
                  fill="#EFECE6"
                >
                  BOX #04
                </text>

                {/* Place */}
                <rect x="258" y="104" width="9" height="9" fill="#B8C1CA" />
                <text
                  x="274"
                  y="102"
                  style={LABEL_FONT}
                  fontSize="8"
                  letterSpacing="1.2"
                  fill="#7C8792"
                >
                  PLACE
                </text>
                <text
                  x="274"
                  y="115"
                  style={LABEL_FONT}
                  fontSize="10.5"
                  fill="#EFECE6"
                >
                  COASTAL HOUSE
                </text>

                {/* Promise */}
                <rect x="20" y="146" width="9" height="9" fill="#E8845E" />
                <text
                  x="36"
                  y="144"
                  style={LABEL_FONT}
                  fontSize="8"
                  letterSpacing="1.2"
                  fill="#7C8792"
                >
                  PROMISE
                </text>
                <text
                  x="36"
                  y="157"
                  style={LABEL_FONT}
                  fontSize="10.5"
                  fill="#EFECE6"
                >
                  I WILL CALL BACK
                </text>

                {/* Contradiction */}
                <rect x="136" y="216" width="9" height="9" fill="#C85A32" />
                <text
                  x="152"
                  y="214"
                  style={LABEL_FONT}
                  fontSize="8"
                  letterSpacing="1.2"
                  fill="#7C8792"
                >
                  CONTRADICTION
                </text>
                <text
                  x="152"
                  y="227"
                  style={LABEL_FONT}
                  fontSize="10.5"
                  fill="#EFECE6"
                >
                  WRONG NUMBER
                </text>

                <line
                  x1="0"
                  y1="268"
                  x2="360"
                  y2="268"
                  stroke="#262C33"
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="278"
                  style={LABEL_FONT}
                  fontSize="8"
                  letterSpacing="1"
                  fill="#7C8792"
                >
                  0x00 / STATIC SAMPLE / 1PX EDGES
                </text>
              </svg>
            </div>
          </div>

          <div className="border-t border-[#262C33] bg-[#13171B] lg:col-span-5 lg:border-t-0">
            <div className="border-b border-[#262C33] bg-[#1B2228] px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#EFECE6]">
              Legend / typed nodes
            </div>

            <ul className="px-4">
              {LEGEND.map((entry) => (
                <li
                  key={entry.label}
                  className="flex items-center gap-3 border-b border-[#262C33] py-2.5 last:border-b-0"
                >
                  <span
                    aria-hidden="true"
                    className="h-[8px] w-[8px] shrink-0 rounded-none"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="w-[86px] shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8792]">
                    {entry.label}
                  </span>
                  <span className="min-w-0 font-mono text-[10px] text-[#EFECE6]">
                    {entry.value}
                  </span>
                </li>
              ))}
            </ul>

            <div className="border-t border-[#262C33] p-4">
              <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#A6B0B9]">
                Extraction is decoupled from the low-latency voice path. Nodes
                persist in an isolated SQLite WAL database, scoped to one
                session.
              </p>
              <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#7C8792]">
                No audio stored / 30-day transcript TTL / reset any time
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default MemoryGraph;
