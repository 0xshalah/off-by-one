import data from "@/content/offbyone-landing.en.json";
import { StatusSquare } from "./ConsolePrimitives";

/**
 * Compact terminal disclosure. Native details elements keep it keyboard
 * operable without shipping client JavaScript.
 */
export function PrivacyTerminal() {
  const section = data.faq;

  return (
    <section
      id="privacy"
      aria-labelledby="privacy-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-6 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              08 // Privacy // Integrity and mechanics
            </p>
            <h2
              id="privacy-heading"
              className="mt-2 font-serif text-3xl leading-tight tracking-[-0.01em] text-[#EFECE6] sm:text-4xl"
            >
              The fine print, plainly.
            </h2>
          </div>
          <p className="max-w-[500px] font-display text-sm leading-relaxed text-[#A6B0B9]">
            {section.subheadline}
          </p>
        </div>

        <div className="p-5 sm:p-8 lg:p-10">
          <div className="border border-[#3C4650] bg-[#13171B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C33] bg-[#1B2228] px-4 py-2.5">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#A6B0B9]">
                operator@off-by-one:~$ disclosure --all
              </p>
              <span className="inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#A6B0B9]">
                <StatusSquare tone="passed" />
                READ ONLY
              </span>
            </div>

            <div className="px-4">
              {section.items.map((item) => (
                <details
                  key={item.number}
                  className="group border-b border-[#262C33] py-3 last:border-b-0"
                >
                  <summary className="flex cursor-pointer list-none items-start gap-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E] [&::-webkit-details-marker]:hidden">
                    <span className="shrink-0 text-[#E8845E]">
                      {item.number}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[9px] tracking-[0.12em] text-[#7C8792]">
                        {item.topic}
                      </span>
                      <span className="mt-1 block font-display text-[13px] normal-case tracking-normal text-[#EFECE6]">
                        {item.question}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="ml-auto shrink-0 font-mono text-[12px] text-[#7C8792] group-open:text-[#E8845E]"
                    >
                      +
                    </span>
                  </summary>

                  <div className="mt-3 pl-7">
                    <p className="max-w-[760px] font-display text-[13px] leading-[1.7] text-[#B8C1CA]">
                      {item.answer}
                    </p>
                    <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#7C8792]">
                      {item.tag}
                    </p>
                  </div>
                </details>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#262C33] bg-[#111417] px-4 py-2.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#7C8792]">
              <span className="inline-flex items-center gap-1.5">
                <StatusSquare tone="live" /> No audio stored
              </span>
              <span className="inline-flex items-center gap-1.5">
                <StatusSquare tone="live" /> 30-day text TTL
              </span>
              <span className="inline-flex items-center gap-1.5">
                <StatusSquare tone="live" /> No accounts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <StatusSquare tone="live" /> Reset any time
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default PrivacyTerminal;
