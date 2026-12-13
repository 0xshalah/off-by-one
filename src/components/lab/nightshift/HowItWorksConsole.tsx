import data from "@/content/offbyone-landing.en.json";
import { StatusSquare } from "./ConsolePrimitives";

/**
 * Four console blocks for the real pipeline: connection, turn-taking,
 * extraction, and the deterministic branch. No invented diagrams.
 */
export function HowItWorksConsole() {
  const section = data.howItWorks;

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-6 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              06 // How it works // System architecture
            </p>
            <h2
              id="how-it-works-heading"
              className="mt-2 font-serif text-3xl leading-tight tracking-[-0.01em] text-[#EFECE6] sm:text-4xl"
            >
              Four blocks on the board.
            </h2>
          </div>
          <p className="max-w-[520px] font-display text-sm leading-relaxed text-[#A6B0B9]">
            {section.subheadline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#262C33] bg-[#13171B] px-5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792] sm:px-8 lg:px-10">
          <span className="text-[#EFECE6]">Pipeline</span>
          <span>Initiation</span>
          <span aria-hidden="true" className="text-[#3C4650]">
            -&gt;
          </span>
          <span>Turn-taking</span>
          <span aria-hidden="true" className="text-[#3C4650]">
            -&gt;
          </span>
          <span>Extraction</span>
          <span aria-hidden="true" className="text-[#3C4650]">
            -&gt;
          </span>
          <span>Branch</span>
          <span className="ml-auto inline-flex items-center gap-1.5">
            <StatusSquare tone="live" />
            <span className="text-[#D6D1C7]">Real-time</span>
          </span>
        </div>

        <ol className="grid grid-cols-1 gap-px bg-[#262C33] md:grid-cols-2 lg:grid-cols-4">
          {section.steps.map((step) => (
            <li
              key={step.number}
              className="flex flex-col justify-between bg-[#111417] p-4 sm:p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
                    <span className="text-[#E8845E]">{step.number}</span> /{" "}
                    {step.code}
                  </h3>
                  <StatusSquare tone="pending" />
                </div>
                <p className="mt-1.5 font-display text-sm text-[#A6B0B9]">
                  {step.subtitle}
                </p>
                <p className="mt-4 border-t border-[#262C33] pt-3 font-display text-[13px] leading-[1.7] text-[#B8C1CA]">
                  {step.description}
                </p>
              </div>

              <p className="mt-5 font-mono text-[8.5px] uppercase leading-relaxed tracking-[0.1em] text-[#7C8792]">
                {step.footerTag}
              </p>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262C33] bg-[#1B2228] px-5 py-3 sm:px-8 lg:px-10">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#A6B0B9]">
              {section.stackFooter.stack}
            </p>
            <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#A6B0B9]">
              {section.stackFooter.telemetry}
            </p>
          </div>
          <a
            href={section.stackFooter.ctaHref}
            className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#E8845E] transition-colors hover:text-[#D6D1C7] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
          >
            {section.stackFooter.ctaLabel} -&gt;
          </a>
        </div>
      </div>
    </section>
  );
}

export default HowItWorksConsole;
