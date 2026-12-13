import data from "@/content/offbyone-landing.en.json";

const SECTION = data.theArc;

export function EndingsSection() {
  return (
    <section
      id="endings"
      aria-labelledby="endings-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="border-b border-[#262C33] px-4 py-10 sm:px-8 lg:col-span-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-14">
            <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A6B0B9]">
              <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
              04 / Terminal States
            </p>
            <h2
              id="endings-heading"
              className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
            >
              <span className="block">Three ways the</span>
              <span className="block">
                fifth call <em className="italic text-[#C85A32]">ends.</em>
              </span>
            </h2>
            <p className="mt-4 max-w-[62ch] font-display text-[15px] leading-[1.7] text-[#B8C1CA] sm:text-base">
              Call 05 resolves against explicit thresholds. Mira keeps the house, postpones
              the sale, or signs the papers flatly. Accumulated trust and recalled facts do
              the deciding.
            </p>
          </div>

          <div className="flex items-end px-4 py-6 sm:px-8 lg:col-span-4 lg:px-8 lg:py-10">
            <p className="font-mono text-[9px] uppercase leading-[1.8] tracking-[0.12em] text-[#7C8792]">
              No ending is chosen by the model at random.
              <span className="mt-1 block text-[#A6B0B9]">
                The server evaluates trust and fact counts, then delivers one terminal state.
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-px border-t border-[#262C33] bg-[#262C33] lg:grid-cols-3">
          {SECTION.endings.map((ending, index) => (
            <article
              key={ending.branch}
              className={`relative flex flex-col p-5 sm:p-7 lg:p-8 ${
                ending.highlighted ? "bg-[#13171B]" : "bg-[#111417]"
              }`}
            >
              {ending.highlighted ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[3px] bg-[#C85A32]"
                />
              ) : null}

              <div className="flex items-center justify-between gap-3 font-mono text-[8.5px] uppercase tracking-[0.14em]">
                <span className={ending.highlighted ? "text-[#E8845E]" : "text-[#7C8792]"}>
                  {ending.branch}
                </span>
                <span className="text-[#7C8792]">{`0${index + 1}`}</span>
              </div>

              <h3 className="mt-5 font-serif text-3xl font-normal leading-[1.05] text-[#EFECE6] sm:text-4xl">
                {ending.title}
              </h3>

              <p className="mt-4 inline-block border border-[#2E363E] px-2.5 py-1.5 font-mono text-[9px] uppercase leading-[1.5] tracking-[0.1em] text-[#D6D1C7]">
                {ending.condition}
              </p>

              <p className="mt-4 font-display text-sm leading-[1.7] text-[#B8C1CA]">
                {ending.description}
              </p>

              <p className="mt-auto border-t border-[#262C33] pt-3 font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792]">
                {ending.highlighted
                  ? "Requires at least 3 recalled facts"
                  : index === 1
                    ? "Fewer than 3 facts can still land here"
                    : "Closes the door on the friendship"}
              </p>
            </article>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262C33] bg-[#13171B] px-4 py-3.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#A6B0B9] sm:px-8 sm:text-[9.5px]">
          <span>Character: Mira Halvorsen, 41, archivist</span>
          <span className="text-[#7C8792]">Outbound callback from Call 02 / Epilogue voicemail after Call 05</span>
        </div>
      </div>
    </section>
  );
}

export default EndingsSection;
