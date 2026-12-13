import landing from "@/content/offbyone-landing.en.json";

/**
 * Archive variant FAQ.
 * Two-column question and answer rows with hanging numbered topic labels.
 */
export function ArchiveFaq() {
  const items = landing.faq.items;

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-[#D6D1C7] bg-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col gap-5 border-b border-[#111417] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B24822]">
              05 / FAQ
            </p>
            <h2
              id="faq-heading"
              className="mt-3 font-serif text-[clamp(2.1rem,4.4vw,3.4rem)] leading-none tracking-[-0.02em] text-[#111417]"
            >
              Questions, answered.
            </h2>
          </div>
          <p className="max-w-[36rem] font-display text-[14px] leading-[1.7] text-[#55616D]">
            Privacy, access, memory, and replay. The short version: no account,
            no audio, and text that lives for 30 days.
          </p>
        </div>

        <div>
          {items.map((item) => (
            <article
              key={item.number}
              className="grid gap-3 border-b border-[#D6D1C7] py-6 md:grid-cols-12 md:gap-8"
            >
              <div className="md:col-span-3">
                <p className="font-mono text-[9px] uppercase leading-[1.7] tracking-[0.12em] text-[#55616D]">
                  <span className="text-[#B24822]">{item.number}</span>
                  {" / "}
                  {item.topic}
                </p>
              </div>

              <div className="min-w-0 border-[#D6D1C7] md:col-span-9 md:border-l md:pl-8">
                <h3 className="max-w-[34ch] font-serif text-[clamp(1.45rem,2.2vw,1.9rem)] leading-[1.15] tracking-[-0.01em] text-[#111417]">
                  {item.question}
                </h3>
                <p className="mt-2.5 max-w-[70ch] font-display text-[14.5px] leading-[1.75] text-[#111417]">
                  {item.answer}
                </p>
                <p className="mt-3 font-mono text-[9px] uppercase leading-[1.6] tracking-[0.1em] text-[#55616D]">
                  {item.tag}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default ArchiveFaq;
