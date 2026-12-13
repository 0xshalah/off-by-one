import data from "@/content/offbyone-landing.en.json";

const SECTION = data.howItWorks;
const STEPS = SECTION.steps;

export function ProcessSection() {
  const wideStep = STEPS[3];

  return (
    <section
      id="mechanism"
      aria-labelledby="mechanism-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="border-b border-[#262C33] px-4 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
          <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A6B0B9]">
            <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
            03 / The Mechanism
          </p>
          <h2
            id="mechanism-heading"
            className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
          >
            <span className="block">{SECTION.headlineLine1}</span>
            <span className="block">
              {SECTION.headlineLine2Prefix}
              <em className="italic text-[#C85A32]">{SECTION.headlineLine2Italic}</em>
            </span>
          </h2>
          <p className="mt-4 max-w-[72ch] font-display text-[15px] leading-[1.7] text-[#B8C1CA] sm:text-base">
            {SECTION.subheadline}
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-px bg-[#262C33] sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.slice(0, 3).map((step) => (
            <li key={step.number} className="flex flex-col bg-[#111417] p-5 sm:p-6 lg:p-7">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-serif text-4xl leading-none text-[#C85A32]">
                  {step.number}
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C8792]">
                  {step.code}
                </span>
              </div>

              <div className="mt-5 overflow-hidden border border-[#262C33] bg-[#13171B]">
                <img
                  src={step.svgPath}
                  alt={step.imageAlt}
                  width={420}
                  height={220}
                  className="block h-auto w-full"
                />
              </div>

              <h3 className="mt-5 font-display text-base font-semibold text-[#EFECE6]">
                {step.subtitle}
              </h3>
              <p className="mt-2 font-display text-sm leading-[1.7] text-[#B8C1CA]">
                {step.description}
              </p>

              <p className="mt-auto border-t border-[#262C33] pt-3 font-mono text-[8.5px] uppercase leading-[1.6] tracking-[0.12em] text-[#7C8792]">
                {step.footerTag}
              </p>
            </li>
          ))}

          <li className="bg-[#111417] sm:col-span-2 lg:col-span-3">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="border-b border-[#262C33] p-5 sm:p-6 lg:col-span-8 lg:border-b-0 lg:border-r lg:p-7">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-serif text-4xl leading-none text-[#C85A32]">
                    {wideStep.number}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C8792]">
                    {wideStep.code}
                  </span>
                </div>
                <div className="mt-5 overflow-hidden border border-[#262C33] bg-[#13171B]">
                  <img
                    src={wideStep.svgPath}
                    alt={wideStep.imageAlt}
                    width={920}
                    height={200}
                    className="block h-auto w-full"
                  />
                </div>
              </div>

              <div className="flex flex-col p-5 sm:p-6 lg:col-span-4 lg:p-7">
                <h3 className="font-display text-base font-semibold text-[#EFECE6]">
                  {wideStep.subtitle}
                </h3>
                <p className="mt-2 font-display text-sm leading-[1.7] text-[#B8C1CA]">
                  {wideStep.description}
                </p>
                <p className="mt-auto border-t border-[#262C33] pt-3 font-mono text-[8.5px] uppercase leading-[1.6] tracking-[0.12em] text-[#7C8792]">
                  {wideStep.footerTag}
                </p>
              </div>
            </div>
          </li>
        </ol>

        <div className="flex flex-col gap-3 border-t border-[#262C33] bg-[#13171B] px-4 py-4 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <p className="font-mono text-[8.5px] uppercase leading-[1.7] tracking-[0.1em] text-[#A6B0B9] sm:text-[9.5px]">
            {SECTION.stackFooter.stack}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-mono text-[8.5px] uppercase leading-[1.7] tracking-[0.1em] text-[#7C8792] sm:text-[9.5px]">
              {SECTION.stackFooter.telemetry}
            </span>
            <a
              href={SECTION.stackFooter.ctaHref}
              className="inline-flex min-h-[36px] items-center gap-2 border border-[#2E363E] px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              {SECTION.stackFooter.ctaLabel}
              <span aria-hidden="true">-&gt;</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ProcessSection;
