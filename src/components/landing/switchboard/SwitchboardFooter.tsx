import { OffByOneLogo } from "@/components/OffByOneLogo";
import { PstnLauncher } from "@/components/pstn/PstnLauncher";

const EXPERIENCE_LINKS = [
  { label: "Answer Call 01", href: "/call" },
  { label: "Dial via Browser", href: "/call?mode=browser" },
  { label: "Call by Phone", href: "/call?mode=pstn" },
  { label: "Judge View", href: "/judge" },
] as const;

const TECHNICAL_LINKS = [
  { label: "The Five Calls", href: "#calls" },
  { label: "System Architecture", href: "#mechanism" },
  { label: "Terminal Endings", href: "#endings" },
  { label: "System Docs", href: "/docs" },
  { label: "Ending Dossier", href: "/ending" },
  { label: "FAQ", href: "#faq" },
  { label: "Lab Index", href: "/lab" },
] as const;

export function SwitchboardFooter({ lab = false }: { lab?: boolean }) {
  const technicalLinks = lab
    ? TECHNICAL_LINKS
    : TECHNICAL_LINKS.filter((link) => link.href !== "/lab");

  return (
    <footer className={`bg-[#111417] text-[#EFECE6] ${lab ? "pb-14" : "pb-8"}`}>
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="border-b border-[#262C33] p-5 sm:p-7 lg:col-span-5 lg:border-b-0 lg:border-r">
            <a
              href="/"
              aria-label="Off by One home"
              className="inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            >
              <OffByOneLogo variant="compact" theme="dark" size={28} interactive={false} />
            </a>
            <p className="mt-4 max-w-[34ch] font-display text-sm leading-[1.65] text-[#D6D1C7]">
              Five calls. One memory graph. Three branching endings.
            </p>
            <p className="mt-2 font-display text-xs leading-[1.6] text-[#A6B0B9]">
              A serialized real-time voice fiction experience from the Twilio Voice AI
              Hackathon, Track 2: The Voice-First NPC.
            </p>
            <p className="mt-4 font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792]">
              MIT license / No audio stored / 30-day text TTL
            </p>
          </div>

          <div className="border-b border-[#262C33] p-5 sm:p-7 lg:col-span-3 lg:border-b-0 lg:border-r">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C8792]">
              Experience
            </p>
            <ul className="mt-4 space-y-2.5">
              {EXPERIENCE_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="font-display text-sm text-[#B8C1CA] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-5 sm:p-7 lg:col-span-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C8792]">
              Technical
            </p>
            <ul className="mt-4 space-y-2.5">
              {technicalLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="font-display text-sm text-[#B8C1CA] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <PstnLauncher label="PSTN dial-in" variant="link" />
            </div>
            <p className="mt-5 border border-[#2E363E] px-3 py-2 font-mono text-[8.5px] uppercase leading-[1.7] tracking-[0.1em] text-[#A6B0B9]">
              Twilio Conversation Relay / Gemini 2.5 Flash / ElevenLabs Flash v2.5 / SQLite WAL
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#262C33] px-4 py-3.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#7C8792] sm:px-7">
          <span>Off by One. Serialized voice fiction. MIT license.</span>
          <span>AI voice experience / live transcript / no audio stored</span>
          <span>{lab ? "Switchboard / Variant A" : "Off by One / Landing"}</span>
        </div>
      </div>
    </footer>
  );
}

export default SwitchboardFooter;
