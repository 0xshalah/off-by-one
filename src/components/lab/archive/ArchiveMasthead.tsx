import { OffByOneLogo } from "@/components/OffByOneLogo";
import landing from "@/content/offbyone-landing.en.json";

const NAV_ITEMS = [
  { label: "The calls", href: "#calls" },
  { label: "Endings", href: "#endings" },
  { label: "Under the paper", href: "#proof" },
  { label: "FAQ", href: "#faq" },
];

/**
 * Archive variant masthead.
 * A small mark, a quiet wordmark, the issue line, and the disclosure strip.
 * Everything sits on paper: no inherited dark surfaces are used here.
 */
export function ArchiveMasthead() {
  return (
    <header className="border-b border-[#111417] bg-[#EFECE6] text-[#111417]">
      <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-4 sm:py-5">
          <a
            href="/"
            aria-label={`${landing.meta.brandName}: ${landing.meta.brandSubtitle}`}
            className="inline-flex items-center gap-3 rounded-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B24822]"
          >
            <OffByOneLogo
              variant="icon"
              theme="light"
              size={30}
              interactive={false}
            />
            <span className="flex flex-col gap-1.5">
              <span className="font-serif text-[23px] uppercase leading-none tracking-[0.05em] text-[#111417]">
                Off by One
              </span>
              <span className="font-mono text-[9px] uppercase leading-none tracking-[0.18em] text-[#55616D]">
                Serialized voice fiction
              </span>
            </span>
          </a>

          <nav
            aria-label="Archive sections"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="inline-flex min-h-[32px] min-w-[24px] items-center justify-center rounded-none font-mono text-[10px] uppercase tracking-[0.14em] text-[#111417] underline decoration-transparent underline-offset-4 transition-colors hover:decoration-[#B24822] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822]"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/call"
              className="inline-flex min-h-[32px] items-center rounded-none border-b border-[#B24822] font-mono text-[10px] uppercase tracking-[0.14em] text-[#B24822] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822]"
            >
              Call 01
            </a>
          </nav>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t border-[#D6D1C7] py-2.5">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#55616D]">
            Five calls / One memory / A serialized voice fiction
          </p>
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#55616D]">
            Twilio Voice AI Hackathon / Track 2
          </p>
        </div>
      </div>

      <div className="border-t border-[#D6D1C7]">
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#55616D] sm:px-8 lg:px-12">
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 bg-[#B24822]"
          />
          <span>AI voice experience</span>
          <span aria-hidden="true">|</span>
          <span>Live transcript enabled</span>
          <span aria-hidden="true">|</span>
          <span>No audio stored</span>
          <span aria-hidden="true">|</span>
          <span>30-day text TTL</span>
        </div>
      </div>
    </header>
  );
}

export default ArchiveMasthead;
