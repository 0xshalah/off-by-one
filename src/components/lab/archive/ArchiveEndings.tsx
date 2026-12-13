import landing from "@/content/offbyone-landing.en.json";

const CONSEQUENCES = [
  "The house stays. The mailbox loses a name.",
  "The sale waits. The house feels less empty.",
  "The papers are signed. The door closes politely.",
];

/**
 * Archive variant endings.
 * Three editorial columns with the exact thresholds and a short consequence.
 */
export function ArchiveEndings() {
  const endings = landing.theArc.endings;

  return (
    <section
      id="endings"
      aria-labelledby="endings-heading"
      className="border-t border-[#D6D1C7] bg-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B24822]">
              03 / Endings
            </p>
            <h2
              id="endings-heading"
              className="mt-3 max-w-[18ch] font-serif text-[clamp(2.1rem,4.4vw,3.4rem)] leading-[0.98] tracking-[-0.02em] text-[#111417]"
            >
              Three ways it ends.
            </h2>
          </div>
          <p className="max-w-[36rem] border-[#D6D1C7] font-display text-[14px] leading-[1.7] text-[#55616D] lg:border-l lg:pl-6">
            Call 05 is terminal. Accumulated trust and verbatim facts choose the
            branch. There is no fourth ending and no improvising past a gate.
          </p>
        </div>

        <div className="mt-8 grid gap-px border border-[#D6D1C7] bg-[#D6D1C7] lg:grid-cols-3">
          {endings.map((ending, index) => (
            <article
              key={ending.branch}
              className="flex flex-col bg-[#EFECE6] p-5 sm:p-7"
            >
              <div
                aria-hidden="true"
                className={`h-[2px] w-10 ${
                  ending.highlighted ? "bg-[#C85A32]" : "bg-[#D6D1C7]"
                }`}
              />
              <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
                {ending.branch}
              </p>
              <p className="mt-1.5 font-mono text-[9px] uppercase leading-[1.6] tracking-[0.06em] text-[#B24822]">
                {ending.condition}
              </p>
              <h3 className="mt-5 font-serif text-[2rem] leading-none tracking-[-0.01em] text-[#111417]">
                {ending.title}
              </h3>
              <p className="mt-3 font-display text-[14px] leading-[1.7] text-[#111417]">
                {ending.description}
              </p>
              <p className="mt-auto border-t border-[#D6D1C7] pt-4 font-serif text-[1.15rem] italic leading-[1.4] text-[#111417]">
                {CONSEQUENCES[index]}
              </p>
            </article>
          ))}
        </div>

        <p className="mt-4 font-mono text-[9px] uppercase leading-[1.7] tracking-[0.1em] text-[#55616D]">
          Measured across Calls 01-04 / Delivered in Call 05 / Reset
          available after the epilogue
        </p>
      </div>
    </section>
  );
}

export default ArchiveEndings;
