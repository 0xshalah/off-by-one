import { OffByOneLogo } from "@/components/OffByOneLogo";
import landing from "@/content/offbyone-landing.en.json";

const TECHNICAL_LINKS = [
  { label: "Live judge dashboard", href: "/judge" },
  { label: "Five-call state machine", href: "/#calls" },
  { label: "System architecture", href: "/#mechanism" },
  { label: "FAQ", href: "#faq" },
];

/**
 * Archive variant footer.
 * A last editorial CTA, a colophon of links, the hackathon entry, and the
 * discreet fixed lab badge.
 */
export function ArchiveFooter() {
  const { meta, footer } = landing;

  return (
    <footer className="border-t-[3px] border-[#111417] bg-[#EFECE6] text-[#111417]">
      <div className="mx-auto w-full max-w-[1320px] px-5 pb-20 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:px-12 lg:pb-24 lg:pt-20">
        <div className="grid gap-9 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B24822]">
              The first call
            </p>
            <h2 className="mt-4 max-w-[20ch] font-serif text-[clamp(2.3rem,4.4vw,4rem)] leading-[0.98] tracking-[-0.02em] text-[#111417]">
              <span className="block">The first call is an accident.</span>
              <span className="mt-1 block italic text-[#B24822]">
                The other four are deliberate.
              </span>
            </h2>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-[#D6D1C7] lg:pl-8">
            <a
              href="/call"
              className="inline-flex min-h-[50px] items-center rounded-none bg-[#B24822] px-6 font-display text-sm font-semibold text-[#EFECE6] transition-colors hover:bg-[#111417] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111417]"
            >
              Answer Call 01
            </a>
            <p className="mt-4 max-w-[30ch] font-display text-[13px] leading-[1.7] text-[#55616D]">
              A 2-second AI disclosure, then Mira picks up. Live transcript, no
              audio stored.
            </p>
            <a
              href="/judge"
              className="mt-4 inline-flex min-h-[40px] items-center rounded-none border-b border-[#B24822] font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#B24822] underline decoration-transparent underline-offset-4 transition-colors hover:decoration-[#B24822] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822]"
            >
              Inspect the judge view
            </a>
          </div>
        </div>

        <div className="mt-12 grid gap-8 border-t border-[#D6D1C7] pt-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <a
              href="/"
              aria-label="Off by One home"
              className="inline-flex items-center gap-3 rounded-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B24822]"
            >
              <OffByOneLogo
                variant="icon"
                theme="light"
                size={26}
                interactive={false}
              />
              <span className="font-serif text-[18px] uppercase tracking-[0.05em] text-[#111417]">
                Off by One
              </span>
            </a>
            <p className="mt-4 max-w-[28ch] font-display text-[13px] leading-[1.7] text-[#111417]">
              {footer.tagline}
            </p>
            <p className="mt-2 font-display text-[12px] leading-[1.6] text-[#55616D]">
              {footer.subTagline}
            </p>
            <p className="mt-4 inline-block border border-[#111417] px-2 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-[#111417]">
              {meta.license} license
            </p>
          </div>

          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
              {footer.columnHeadings.experience}
            </p>
            <ul className="mt-4 list-none space-y-2.5">
              {footer.experienceLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="inline-block rounded-none py-0.5 font-display text-[13px] text-[#111417] underline decoration-[#55616D] underline-offset-4 transition-colors hover:decoration-[#B24822] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
              {footer.columnHeadings.technical}
            </p>
            <ul className="mt-4 list-none space-y-2.5">
              {TECHNICAL_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="inline-block rounded-none py-0.5 font-display text-[13px] text-[#111417] underline decoration-[#55616D] underline-offset-4 transition-colors hover:decoration-[#B24822] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
              {footer.columnHeadings.hackathon}
            </p>
            <p className="mt-4 font-display text-[13px] leading-[1.7] text-[#111417]">
              {meta.event}
            </p>
            <p className="mt-1.5 font-display text-[13px] leading-[1.7] text-[#111417]">
              {meta.track}
            </p>
            <p className="mt-3 font-mono text-[9px] uppercase leading-[1.7] tracking-[0.1em] text-[#55616D]">
              No accounts / No audio stored / Text TTL 30 days
            </p>
            <a
              href="/lab"
              className="mt-3 inline-block rounded-none border-b border-[#B24822] font-mono text-[9px] uppercase tracking-[0.14em] text-[#B24822] underline decoration-transparent underline-offset-4 transition-colors hover:decoration-[#B24822] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822]"
            >
              Lab variant C / Archive
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#D6D1C7] pr-24 pt-4 font-mono text-[9px] uppercase leading-[1.7] tracking-[0.1em] text-[#55616D] sm:pr-28">
          <span>{footer.copyright}</span>
          <span>{footer.disclosure}</span>
          <span>{footer.buildMeta}</span>
        </div>
      </div>

      <a
        href="/lab"
        aria-label="Lab / Archive: return to the lab index"
        className="fixed bottom-4 right-4 z-50 inline-flex min-h-[44px] items-center gap-2 rounded-none border border-[#111417] bg-[#EFECE6] px-3 py-2 font-mono text-[9px] uppercase tracking-[0.14em] text-[#111417] transition-colors hover:bg-[#111417] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822] print:hidden"
      >
        <span
          aria-hidden="true"
          className="inline-block h-1.5 w-1.5 bg-[#B24822]"
        />
        Lab / Archive
      </a>
    </footer>
  );
}

export default ArchiveFooter;
