import data from "@/content/offbyone-landing.en.json";
import { StatusSquare } from "./ConsolePrimitives";

const RANGES = [
  { start: 70, width: 30, color: "#E8845E", label: "70-100" },
  { start: 40, width: 30, color: "#C85A32", label: "40-69" },
  { start: 0, width: 40, color: "#7C8792", label: "00-39" },
] as const;

/**
 * Three terminal branches with a shared 0-100 trust scale. Branch A is
 * highlighted because it is the only ending that keeps the house.
 */
export function EndingsBoard() {
  const section = data.theArc;

  return (
    <section
      id="endings"
      aria-labelledby="endings-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-6 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              07 // Endings // Call 05
            </p>
            <h2
              id="endings-heading"
              className="mt-2 font-serif text-3xl leading-tight tracking-[-0.01em] text-[#EFECE6] sm:text-4xl"
            >
              Three ways the door closes.
            </h2>
          </div>
          <p className="max-w-[500px] font-display text-sm leading-relaxed text-[#A6B0B9]">
            The final branch is deterministic. Accumulated trust and the count
            of recalled facts decide which ending Mira delivers.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-px bg-[#262C33]">
          {section.endings.map((ending, index) => {
            const range = RANGES[index];
            const highlighted = ending.highlighted;

            return (
              <article
                key={ending.branch}
                className={`grid grid-cols-1 gap-4 px-5 py-5 sm:px-8 lg:grid-cols-12 lg:items-center lg:px-10 ${
                  highlighted
                    ? "border-l-2 border-l-[#C85A32] bg-[#13171B]"
                    : "bg-[#111417]"
                }`}
              >
                <div className="lg:col-span-4">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em]">
                    <StatusSquare tone={highlighted ? "live" : "idle"} />
                    <span
                      className={
                        highlighted ? "text-[#E8845E]" : "text-[#A6B0B9]"
                      }
                    >
                      {ending.branch}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-semibold leading-tight text-[#EFECE6]">
                    {ending.title}
                  </h3>
                  <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#7C8792]">
                    {ending.condition}
                  </p>
                </div>

                <p className="font-display text-sm leading-[1.7] text-[#B8C1CA] lg:col-span-4">
                  {ending.description}
                </p>

                <div className="lg:col-span-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8792]">
                    <span>Trust threshold</span>
                    <span className="tabular-nums text-[#EFECE6]">
                      {range.label}
                    </span>
                  </div>
                  <div
                    role="img"
                    aria-label={`Trust range ${range.label} on a 0 to 100 scale`}
                    className="relative mt-2 h-[6px] w-full rounded-none bg-[#262C33]"
                  >
                    <span
                      className="absolute inset-y-0 rounded-none"
                      style={{
                        left: `${range.start}%`,
                        width: `${range.width}%`,
                        backgroundColor: range.color,
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -top-[2px] h-[10px] w-px bg-[#3C4650]"
                      style={{ left: "40%" }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -top-[2px] h-[10px] w-px bg-[#3C4650]"
                      style={{ left: "70%" }}
                    />
                  </div>
                  <div className="relative mt-1.5 h-3 font-mono text-[8.5px] tabular-nums text-[#7C8792]">
                    <span className="absolute left-0 top-0">00</span>
                    <span className="absolute left-[40%] top-0 -translate-x-1/2">
                      40
                    </span>
                    <span className="absolute left-[70%] top-0 -translate-x-1/2">
                      70
                    </span>
                    <span className="absolute right-0 top-0">100</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262C33] bg-[#1B2228] px-5 py-3 sm:px-8 lg:px-10">
          <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#A6B0B9]">
            Branch A also requires at least 3 recalled facts
          </p>
          <a
            href="/judge"
            className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#E8845E] transition-colors hover:text-[#D6D1C7] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
          >
            Inspect state machine -&gt;
          </a>
        </div>
      </div>
    </section>
  );
}

export default EndingsBoard;
