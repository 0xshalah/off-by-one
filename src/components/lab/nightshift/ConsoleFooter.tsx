import { OffByOneLogo } from "@/components/OffByOneLogo";
import data from "@/content/offbyone-landing.en.json";
import { StatusSquare } from "./ConsolePrimitives";

const ROUTES = [
  { label: "Answer Call 01", href: "/call" },
  { label: "Browser call", href: "/call?mode=browser" },
  { label: "Phone call (PSTN)", href: "/call?mode=pstn" },
  { label: "Judge view", href: "/judge" },
] as const;

const BOARD = [
  { label: "Channel board", href: "#channels" },
  { label: "Memory graph", href: "#memory" },
  { label: "Telemetry", href: "#telemetry" },
  { label: "Privacy", href: "#privacy" },
] as const;

export function ConsoleFooter() {
  return (
    <footer className="bg-[#111417] text-[#EFECE6]">
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-8 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
              Inbound / five calls
            </p>
            <p className="mt-2 max-w-[520px] font-serif text-2xl leading-tight sm:text-3xl">
              {data.footer.tagline}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/call"
              className="inline-flex min-h-[42px] items-center gap-2 border border-[#C85A32] bg-[#B24822] px-4 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:bg-[#E8845E] hover:text-[#111417] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E]"
            >
              Answer Call 01 <span aria-hidden="true">-&gt;</span>
            </a>
            <a
              href="/judge"
              className="inline-flex min-h-[42px] items-center border border-[#3C4650] bg-[#13171B] px-4 font-mono text-[10px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              Judge view
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-px bg-[#262C33] md:grid-cols-2 lg:grid-cols-4">
          <div className="bg-[#111417] p-5 sm:p-6">
            <a
              href="/"
              aria-label="Off by One home"
              className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            >
              <OffByOneLogo variant="compact" theme="dark" size={28} />
            </a>
            <p className="mt-4 font-display text-sm leading-relaxed text-[#A6B0B9]">
              {data.footer.subTagline}
            </p>
            <p className="mt-3 inline-flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792]">
              <StatusSquare tone="live" />
              Line standby / ready
            </p>
          </div>

          <div className="bg-[#111417] p-5 sm:p-6">
            <h2
              id="footer-experience-heading"
              className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#7C8792]"
            >
              Experience
            </h2>
            <nav aria-labelledby="footer-experience-heading" className="mt-3">
              <ul>
                {ROUTES.map((item) => (
                  <li
                    key={item.href}
                    className="border-b border-[#262C33] py-2 first:border-t first:border-[#262C33]"
                  >
                    <a
                      href={item.href}
                      className="font-mono text-[10px] text-[#B8C1CA] transition-colors hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="bg-[#111417] p-5 sm:p-6">
            <h2
              id="footer-console-heading"
              className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#7C8792]"
            >
              Console
            </h2>
            <nav aria-labelledby="footer-console-heading" className="mt-3">
              <ul>
                {BOARD.map((item) => (
                  <li
                    key={item.href}
                    className="border-b border-[#262C33] py-2 first:border-t first:border-[#262C33]"
                  >
                    <a
                      href={item.href}
                      className="font-mono text-[10px] text-[#B8C1CA] transition-colors hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="bg-[#111417] p-5 sm:p-6">
            <h2 className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#7C8792]">
              Hackathon entry
            </h2>
            <p className="mt-3 font-display text-sm leading-relaxed text-[#B8C1CA]">
              {data.footer.hackathonEntry}
            </p>
            <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#7C8792]">
              No audio stored / 30-day text TTL / no accounts
            </p>
            <p className="mt-3 border border-[#3C4650] px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#D6D1C7]">
              MIT LICENSE
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#7C8792] sm:px-8 lg:px-10">
          <span>{data.footer.copyright}</span>
          <span className="text-[#A6B0B9]">{data.footer.disclosure}</span>
          <span>Twilio Voice AI Hackathon / Track 2</span>
        </div>
      </div>

      <a
        href="/lab"
        aria-label="Lab / B / Night Shift, back to the lab index"
        className="fixed bottom-3 left-3 z-50 max-sm:static max-sm:mt-3 max-sm:mb-1 inline-flex min-h-[34px] items-center gap-2 border border-[#3C4650] bg-[#111417] px-2.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E] sm:bottom-4 sm:left-4 sm:px-3 sm:text-[9.5px]"
      >
        <StatusSquare tone="pending" />
        <span>
          Lab / B<span className="hidden sm:inline"> / Night Shift</span>
        </span>
      </a>
    </footer>
  );
}

export default ConsoleFooter;
