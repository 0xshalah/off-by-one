const CALL_NOTES = [
  "Call 01 is a genuine wrong number, read off a smudged box.",
  "Calls 02 through 05 are deliberate redials. She remembers what you shared.",
  "One of three endings resolves on trust and recalled facts. No account required.",
] as const;

export function ClosingSection() {
  return (
    <section
      aria-labelledby="closing-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="px-4 py-12 sm:px-8 sm:py-16 lg:col-span-8 lg:border-r lg:border-[#262C33] lg:px-12 lg:py-20">
            <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A6B0B9]">
              <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
              07 / The Line
            </p>
            <h2
              id="closing-heading"
              className="mt-5 font-serif text-5xl font-normal leading-[0.96] tracking-[-0.02em] text-[#EFECE6] sm:text-6xl lg:text-[76px]"
            >
              <span className="block">The line is open.</span>
              <span className="block italic text-[#C85A32]">Answer as yourself.</span>
            </h2>
            <p className="mt-5 max-w-[54ch] font-display text-[15px] leading-[1.72] text-[#B8C1CA] sm:text-base">
              Mira is clearing out her father&apos;s house on a cold coast. You are one digit
              away from the probate office. Pick up, and she will remember the rest.
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <a
                href="/call"
                className="inline-flex min-h-[50px] items-center justify-between gap-8 border border-obo-terracotta bg-obo-terracotta-aa px-6 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-obo-paper transition-colors hover:border-obo-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-paper sm:justify-start"
              >
                Answer Call 01
                <span aria-hidden="true" className="text-[13px] font-normal">
                  -&gt;
                </span>
              </a>
              <a
                href="/judge"
                className="inline-flex min-h-[50px] items-center justify-between gap-8 border border-[#2E363E] px-6 font-mono text-[11px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:justify-start"
              >
                Judge View
                <span aria-hidden="true" className="text-[13px] text-[#7C8792]">
                  /judge
                </span>
              </a>
            </div>

            <p className="mt-6 font-mono text-[9px] uppercase leading-[1.8] tracking-[0.12em] text-[#7C8792]">
              AI voice experience / live transcript enabled / no audio stored / 30-day text TTL
            </p>
          </div>

          <div className="border-t border-[#262C33] px-4 py-8 sm:px-8 lg:col-span-4 lg:border-t-0 lg:px-8 lg:py-12">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#A6B0B9]">
              Before you call
            </p>
            <ul className="mt-4">
              {CALL_NOTES.map((note, index) => (
                <li
                  key={note}
                  className="grid grid-cols-[auto_1fr] gap-3 border-t border-[#262C33] py-3.5"
                >
                  <span className="font-mono text-[9px] text-[#E8845E]">{`0${index + 1}`}</span>
                  <span className="font-display text-[13px] leading-[1.65] text-[#B8C1CA]">
                    {note}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 border border-[#2E363E] bg-[#13171B] p-3">
              <p className="font-mono text-[8.5px] uppercase leading-[1.8] tracking-[0.1em] text-[#A6B0B9]">
                Browser sessions use a local UUID. Phone calls isolate by caller ID. No login,
                no third-party tracking, no audio recordings.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ClosingSection;
