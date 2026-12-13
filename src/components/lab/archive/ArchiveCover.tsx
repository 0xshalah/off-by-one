const DEK_ONE =
  "Mira Halvorsen, 41, is clearing her late father Anders's house on a cold coast. One smudged digit in the number on a box marked DAD - DESK puts her on the line with you.";

const DEK_TWO =
  "Five real-time calls follow. One persistent memory graph. Three endings, decided by what you tell her and how much she trusts you.";

/**
 * Archive variant cover.
 * Asymmetric editorial hero: type on the left, a bordered photographic plate
 * on the right, and one thin terracotta rule to open the issue.
 */
export function ArchiveCover() {
  return (
    <section id="cover" aria-labelledby="cover-heading" className="bg-[#EFECE6]">
      <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div className="h-px w-full bg-[#C85A32]" aria-hidden="true" />

        <div className="grid gap-12 py-10 sm:py-14 xl:grid-cols-12 xl:gap-10 lg:py-20">
          <div className="min-w-0 xl:col-span-7 xl:pr-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[#55616D]">
              <span className="text-[#B24822]">Cover story</span>
              <span aria-hidden="true">|</span>
              <span>Call 01 / Inbound</span>
              <span aria-hidden="true">|</span>
              <span>Kitchen landline</span>
            </div>

            <h1
              id="cover-heading"
              className="mt-6 font-serif text-[clamp(2.75rem,6.2vw,4.5rem)] font-normal leading-[0.94] tracking-[-0.02em] text-[#111417]"
            >
              <span className="block">An off-by-one misdial.</span>
              <span className="mt-1 block">
                A stranger who{" "}
                <em className="italic text-[#B24822]">remembers.</em>
              </span>
            </h1>

            <div className="mt-7 max-w-[36rem]">
              <p className="font-display text-[17px] leading-[1.65] text-[#111417]">
                {DEK_ONE}
              </p>
              <p className="mt-4 font-display text-[15px] leading-[1.7] text-[#55616D]">
                {DEK_TWO}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a
                href="/call"
                className="inline-flex min-h-[48px] items-center rounded-none bg-[#B24822] px-6 font-display text-sm font-semibold text-[#EFECE6] transition-colors hover:bg-[#111417] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111417]"
              >
                Answer Call 01
              </a>
              <a
                href="/judge"
                className="inline-flex min-h-[44px] items-center rounded-none border-b border-[#B24822] font-mono text-[10px] uppercase tracking-[0.14em] text-[#B24822] underline decoration-transparent underline-offset-4 transition-colors hover:decoration-[#B24822] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822]"
              >
                Inspect the judge view
              </a>
            </div>

            <p className="mt-6 font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
              2-second AI disclosure
              <span aria-hidden="true" className="px-2">
                /
              </span>
              Live transcript
              <span aria-hidden="true" className="px-2">
                /
              </span>
              No audio stored
            </p>
          </div>

          <figure className="mx-auto w-full max-w-[620px] min-w-0 xl:col-span-5 xl:max-w-none xl:pt-10">
            <div className="mb-2.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
              <span>Plate 01 / The kitchen</span>
              <span>Box #04 / +1</span>
            </div>

            <div className="border border-[#111417] bg-[#EFECE6] p-2">
              <div className="border border-[#D6D1C7]">
                <img
                  src="/assets/images/kitchen-landline-hero.webp"
                  alt="Vintage black kitchen landline telephone beside a kraft cardboard box marked 8920 and 8921 overlooking a misty grey coastal ocean"
                  width={2336}
                  height={1752}
                  className="block h-auto w-full object-cover"
                  style={{
                    filter:
                      "sepia(0.28) saturate(0.78) contrast(1.04) brightness(1.02)",
                  }}
                />
              </div>
            </div>

            <figcaption className="mt-3 border-t border-[#D6D1C7] pt-2.5">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 font-mono text-[9px] uppercase leading-[1.6] tracking-[0.1em] text-[#55616D]">
                <span className="max-w-[31ch]">
                  The landline, the box marked DAD - DESK, and the coast beyond.
                  One digit on the number is smudged.
                </span>
                <span className="text-right">Photograph: production still</span>
              </div>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

export default ArchiveCover;
