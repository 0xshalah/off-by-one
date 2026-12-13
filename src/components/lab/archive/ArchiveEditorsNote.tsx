const EDITORS_NOTE = [
  "This is not a chatbot with a phone number. It is a story told in five real-time calls, written to be listened to one chapter at a time. Each call remembers the last.",
  "Mira is an archivist clearing the house her late father Anders left her on a cold coast. The first call is an accident: a smudged digit in the number on a cardboard box. The next four are deliberate, and so is the distance she keeps.",
  "What you say is extracted asynchronously into a typed memory graph. What she comes to feel about you is counted in trust. Those two things decide how the house ends.",
];

const COLOPHON = [
  { label: "Access", value: "No accounts" },
  { label: "Audio", value: "Never stored" },
  { label: "Transcript", value: "Live, 30-day TTL" },
  { label: "Memory", value: "SQLite WAL graph" },
];

/**
 * Archive variant editor's note.
 * A hanging section label, two text columns, and a small colophon of system facts.
 */
export function ArchiveEditorsNote() {
  return (
    <section
      aria-labelledby="editors-note-heading"
      className="border-t border-[#D6D1C7] bg-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B24822]">
              01 / From the desk
            </p>
            <h2
              id="editors-note-heading"
              className="mt-3 font-serif text-[2rem] leading-none tracking-[-0.01em] text-[#111417]"
            >
              Editor&apos;s Note
            </h2>
            <div className="mt-4 h-px w-14 bg-[#C85A32]" aria-hidden="true" />
            <p className="mt-4 max-w-[22ch] font-mono text-[9px] uppercase leading-[1.7] tracking-[0.12em] text-[#55616D]">
              A serialized fiction about a house, a stranger, and the things a
              memory chooses to keep.
            </p>
          </div>

          <div className="lg:col-span-9">
            <div className="grid gap-x-12 gap-y-7 md:grid-cols-2">
              <p className="font-display text-[15.5px] leading-[1.75] text-[#111417] first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-serif first-letter:text-[3.4rem] first-letter:leading-[0.7] first-letter:text-[#B24822]">
                {EDITORS_NOTE[0]}
              </p>
              <p className="border-[#D6D1C7] font-display text-[15.5px] leading-[1.75] text-[#111417] md:border-l md:pl-12">
                {EDITORS_NOTE[1]}
              </p>
              <p className="max-w-[52rem] border-t border-[#D6D1C7] pt-5 font-display text-[15.5px] leading-[1.75] text-[#55616D] md:col-span-2">
                {EDITORS_NOTE[2]}
              </p>
            </div>

            <div className="mt-9 grid grid-cols-2 gap-px border border-[#D6D1C7] bg-[#D6D1C7] sm:grid-cols-4">
              {COLOPHON.map((item) => (
                <div key={item.label} className="bg-[#EFECE6] p-3.5">
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
                    {item.label}
                  </p>
                  <p className="mt-1.5 font-display text-[13px] leading-tight text-[#111417]">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ArchiveEditorsNote;
