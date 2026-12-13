import data from "@/content/offbyone-landing.en.json";

const HERO = data.hero;
const FOOTER_STRIP = [
  "CALL 01 / A GENUINE MISDIAL",
  "CALLS 02 TO 05 / DELIBERATE REDIALS",
  "ONE PERSISTENT MEMORY GRAPH",
] as const;

export function SwitchboardHero() {
  return (
    <section
      aria-labelledby="switchboard-hero-title"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#262C33] px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#7C8792] sm:px-8">
          <span className="inline-flex items-center gap-2 text-[#A6B0B9]">
            <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
            01 / Initiation
          </span>
          <span>Twilio Voice AI Hackathon / Track 2 / MIT</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-center px-4 py-10 sm:px-8 sm:py-12 lg:col-span-7 lg:border-r lg:border-[#262C33] lg:px-12 lg:py-16 xl:px-16">
            <p className="font-mono text-[9.5px] uppercase leading-[1.8] tracking-[0.14em] text-[#B8C1CA] sm:text-[10.5px]">
              AI Voice Experience
              <span className="mx-2 text-[#3C4650]" aria-hidden="true">
                |
              </span>
              Live Transcript Enabled
              <span className="mx-2 text-[#3C4650]" aria-hidden="true">
                |
              </span>
              No Audio Stored
            </p>

            <h1
              id="switchboard-hero-title"
              className="mt-6 font-serif text-[42px] font-normal leading-[0.96] tracking-[-0.02em] text-[#EFECE6] sm:mt-8 sm:text-[64px] lg:text-[72px] xl:text-[84px]"
            >
              <span className="block">An off-by-one</span>
              <span className="block">misdial.</span>
              <span className="mt-4 block text-[#D6D1C7] sm:mt-5">A stranger who</span>
              <span className="block italic text-[#C85A32]">remembers.</span>
            </h1>

            <p className="mt-6 max-w-[54ch] font-display text-[15px] leading-[1.72] text-[#B8C1CA] sm:mt-8 sm:text-base">
              {HERO.subheadline}
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <a
                href={HERO.primaryCta.href}
                className="inline-flex min-h-[48px] items-center justify-between gap-6 border border-obo-terracotta bg-obo-terracotta-aa px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-obo-paper transition-colors hover:border-obo-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-paper sm:justify-start"
              >
                <span>{HERO.primaryCta.label}</span>
                <span aria-hidden="true" className="text-[13px] font-normal">
                  -&gt;
                </span>
              </a>
              <a
                href="/judge"
                className="inline-flex min-h-[48px] items-center justify-between gap-6 border border-[#2E363E] px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:justify-start"
              >
                <span>Judge View</span>
                <span aria-hidden="true" className="text-[13px] text-[#7C8792]">
                  /judge
                </span>
              </a>
            </div>

            <p className="mt-6 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#7C8792]">
              No account / Browser or phone / Five calls
            </p>
          </div>

          <div className="border-t border-[#262C33] p-4 sm:p-6 lg:col-span-5 lg:border-t-0 lg:p-8">
            <figure className="border border-[#262C33]">
              <div className="relative aspect-[4/3] overflow-hidden bg-[#13171B]">
                <img
                  src="/assets/images/kitchen-landline-hero.webp"
                  alt="A black kitchen landline telephone beside a cardboard box marked DAD and DESK, with a grey coastal window behind it"
                  width={2336}
                  height={1752}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-2.5 top-2.5 border border-[#262C33] bg-[#111417] px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#EFECE6] sm:left-3.5 sm:top-3.5 sm:text-[9.5px]">
                  Incoming / Kitchen Landline
                </div>
                <div className="absolute bottom-2.5 left-2.5 border border-[#262C33] bg-[#111417] px-2 py-1 font-mono text-[8.5px] tracking-[0.06em] text-[#EFECE6] sm:bottom-3.5 sm:left-3.5 sm:text-[9.5px]">
                  BOX #04: 8920 -&gt; 8921 (+1)
                </div>
              </div>
              <figcaption className="grid grid-cols-1 border-t border-[#262C33] bg-[#13171B] sm:grid-cols-2">
                <div className="border-b border-[#262C33] p-4 sm:border-b-0 sm:border-r">
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                    Subject
                  </p>
                  <p className="mt-1.5 font-display text-sm font-semibold text-[#EFECE6]">
                    Mira Halvorsen, 41
                  </p>
                  <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#A6B0B9]">
                    Archivist
                  </p>
                </div>
                <div className="p-4">
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                    Premise
                  </p>
                  <p className="mt-1.5 font-display text-sm leading-[1.55] text-[#D6D1C7]">
                    Clearing out her late father&apos;s house on a cold coast. He died eight
                    months ago.
                  </p>
                </div>
              </figcaption>
            </figure>

            <p className="mt-5 border-l-2 border-[#C85A32] pl-3 font-serif text-lg italic leading-[1.45] text-[#D6D1C7] sm:text-xl">
              &quot;She was one digit off. From Call 02 on, she dials on purpose.&quot;
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 border-t border-[#262C33] sm:grid-cols-3">
          {FOOTER_STRIP.map((item, index) => (
            <div
              key={item}
              className={`px-4 py-3 font-mono text-[9px] uppercase tracking-[0.14em] text-[#A6B0B9] sm:px-8 ${
                index > 0 ? "border-t border-[#262C33] sm:border-l sm:border-t-0" : ""
              }`}
            >
              <span className="mr-2 text-[#E8845E]">{`0${index + 1}`}</span>
              {item}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default SwitchboardHero;
