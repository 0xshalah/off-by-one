/**
 * Archive variant pull quote.
 * One line from Call 02, set large and italic, with a hanging transcript label.
 */
export function ArchivePullQuote() {
  return (
    <section
      aria-labelledby="pull-quote-heading"
      className="border-t border-[#D6D1C7] bg-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1320px] px-5 py-14 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B24822]">
              Transcript excerpt
            </p>
            <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
              Call 02 / Curiosity
            </p>
            <div className="mt-4 h-px w-14 bg-[#C85A32]" aria-hidden="true" />
            <p className="mt-4 max-w-[20ch] font-mono text-[9px] uppercase leading-[1.7] tracking-[0.1em] text-[#55616D]">
              Spoken on the second call. Not a line of narration.
            </p>
          </div>

          <div className="lg:col-span-9 lg:border-l lg:border-[#D6D1C7] lg:pl-10">
            <h2 id="pull-quote-heading" className="sr-only">
              A line from Call 02
            </h2>
            <blockquote>
              <p className="font-serif text-[clamp(2rem,4.5vw,3.6rem)] font-normal italic leading-[1.05] tracking-[-0.015em] text-[#111417]">
                <span aria-hidden="true" className="text-[#C85A32]">
                  &ldquo;
                </span>
                You were just the first person all week who didn&apos;t ask
                what the house is worth.
                <span aria-hidden="true" className="text-[#C85A32]">
                  &rdquo;
                </span>
              </p>
              <footer className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#D6D1C7] pt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
                <span className="text-[#111417]">Mira Halvorsen</span>
                <span aria-hidden="true">/</span>
                <span>Call 02: Curiosity</span>
                <span aria-hidden="true">/</span>
                <span>Verbatim recall</span>
              </footer>
            </blockquote>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ArchivePullQuote;
