import data from "@/content/offbyone-landing.en.json";

const SECTION = data.faq;

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="border-b border-[#262C33] px-4 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
          <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A6B0B9]">
            <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
            06 / Questions
          </p>
          <h2
            id="faq-heading"
            className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
          >
            <span className="block">{SECTION.headlineLine1}</span>
            <span className="block">
              {SECTION.headlineLine2Prefix}
              <em className="italic text-[#C85A32]">{SECTION.headlineLine2Italic}</em>
            </span>
          </h2>
          <p className="mt-4 max-w-[66ch] font-display text-[15px] leading-[1.7] text-[#B8C1CA] sm:text-base">
            {SECTION.subheadline}
          </p>
        </div>

        <div className="border-t border-[#262C33]">
          {SECTION.items.map((item) => (
            <details key={item.number} className="group border-b border-[#262C33]">
              <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-5 transition-colors hover:bg-[#13171B] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:gap-5 sm:px-8 sm:py-6 [&::-webkit-details-marker]:hidden">
                <span className="pt-1 font-mono text-[10px] tracking-[0.1em] text-[#E8845E]">
                  {item.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[15px] font-semibold leading-[1.5] text-[#EFECE6] sm:text-lg">
                    {item.question}
                  </span>
                  <span className="mt-1.5 block font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792] sm:text-[9.5px]">
                    {item.topic}
                  </span>
                </span>
                <span className="relative mt-1 block h-4 w-4 shrink-0" aria-hidden="true">
                  <span className="absolute left-0 top-1/2 h-px w-4 -translate-y-1/2 bg-[#C85A32]" />
                  <span className="absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-[#C85A32] transition-transform group-open:rotate-90" />
                </span>
              </summary>
              <div className="px-4 pb-6 pl-10 sm:px-8 sm:pb-7 sm:pl-[4.25rem]">
                <p className="max-w-[78ch] font-display text-sm leading-[1.75] text-[#B8C1CA]">
                  {item.answer}
                </p>
                <p className="mt-4 font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792] sm:text-[9.5px]">
                  {item.tag}
                </p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export default FaqSection;
