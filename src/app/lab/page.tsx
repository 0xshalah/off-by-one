import type { Metadata } from "next";
import Link from "next/link";
import { OffByOneLogo } from "@/components/OffByOneLogo";

export const metadata: Metadata = {
  title: "Off by One | UI Lab",
  description:
    "Four experimental directions for the Off by One landing page. Same story, different rooms.",
  robots: { index: false, follow: false },
};

const EXPERIMENTS = [
  {
    id: "A",
    href: "/",
    name: "Switchboard Editorial",
    line: "The flagship. A dark literary ledger with a live chapter rail, trust trajectory, and the full arc.",
    note: "Live at /",
    live: true,
    accent: "#C85A32",
  },
  {
    id: "B",
    href: "/lab/nightshift",
    name: "Night Shift Console",
    line: "An operator board. Mono type, channel strips, a sample transcript trace, and a memory graph.",
    note: "Technical / data-dense",
    live: false,
    accent: "#E8845E",
  },
  {
    id: "C",
    href: "/lab/archive",
    name: "Archive Contact Sheet",
    line: "A warm paper magazine. Index cards for the five calls, pull quotes, and an inverted palette.",
    note: "Literary / light theme",
    live: false,
    accent: "#B24822",
  },
  {
    id: "D",
    href: "/lab/onecall",
    name: "One Call Poster",
    line: "A single-screen poster. Oversized serif, a trust dial, and a five-call filmstrip.",
    note: "Radical / one viewport",
    live: false,
    accent: "#D6D1C7",
  },
] as const;

export default function LabPage() {
  return (
    <div className="min-h-screen bg-[#111417] text-[#EFECE6]">
      <header className="border-b border-[#262C33]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-5 sm:px-8">
          <div className="flex items-center gap-4">
            <OffByOneLogo variant="compact" theme="dark" size={28} />
            <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#7C8792]">
              UI Lab / Landing Experiments
            </span>
          </div>
          <Link
            href="/"
            className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#A6B0B9] underline decoration-[#3C4650] underline-offset-4 hover:text-[#EFECE6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C85A32]"
          >
            Open the app
          </Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl px-5 pb-20 pt-14 sm:px-8 sm:pt-20">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#E8845E]">
          04 directions / 01 story
        </p>
        <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-[0.95] tracking-[-0.02em] sm:text-7xl">
          Four rooms for the same <span className="italic">wrong number.</span>
        </h1>
        <p className="mt-7 max-w-2xl font-display text-base leading-7 text-[#A6B0B9]">
          Each page tells the Off by One story with the same mechanics and a different
          hand. Switchboard has graduated to the real home page. The other three remain
          experiments, and the production app routes stay untouched.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[10px] uppercase tracking-[0.2em]">
          <Link
            href="/call"
            className="border-b border-[#C85A32] pb-1 text-[#EFECE6] transition-colors hover:text-[#E8845E] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C85A32]"
          >
            Open the call -&gt;
          </Link>
          <Link
            href="/judge"
            className="border-b border-[#3C4650] pb-1 text-[#A6B0B9] transition-colors hover:text-[#EFECE6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C85A32]"
          >
            Judge view -&gt;
          </Link>
        </div>

        <ul className="mt-14 grid gap-px border border-[#262C33] bg-[#262C33] sm:grid-cols-2">
          {EXPERIMENTS.map((item) => (
            <li key={item.id} className="bg-[#111417]">
              <Link
                href={item.href}
                className="group flex h-full flex-col p-6 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#C85A32] sm:p-8"
              >
                <div className="flex items-start justify-between gap-4">
                  <span
                    className="font-mono text-[11px] uppercase tracking-[0.24em]"
                    style={{ color: "#E8845E" }}
                  >
                    Variant {item.id}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0"
                    style={{ backgroundColor: item.accent }}
                  />
                </div>
                <h2 className="mt-10 font-serif text-3xl leading-none tracking-[-0.01em] transition-colors group-hover:text-[#E8845E]">
                  {item.name}
                </h2>
                <p className="mt-4 flex-1 font-display text-sm leading-6 text-[#A6B0B9]">
                  {item.line}
                </p>
                <div className="mt-8 flex items-center justify-between border-t border-[#262C33] pt-4">
                  <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#7C8792]">
                    {item.note}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#EFECE6]">
                    {item.live ? "Live" : "View"}
                    <span aria-hidden="true" className="ml-2 inline-block transition-transform group-hover:translate-x-1">
                      -&gt;
                    </span>
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 border-l-2 border-[#C85A32] pl-5">
          <p className="font-mono text-[10px] uppercase leading-5 tracking-[0.16em] text-[#7C8792]">
            AI voice experience / live transcript enabled / no audio stored
            <br />
            Experiments are static. The call itself lives at /call.
          </p>
        </div>
      </main>

      <footer className="border-t border-[#262C33]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-6 font-mono text-[9px] uppercase tracking-[0.2em] text-[#7C8792] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>Off by One / Twilio Voice AI Hackathon / Track 2</span>
          <span>MIT / UI Lab / Internal</span>
        </div>
      </footer>
    </div>
  );
}
