export function LabBadge() {
  return (
    <a
      href="/lab"
      aria-label="Lab / A / Switchboard, back to the lab index"
      className="fixed bottom-3 left-3 z-50 inline-flex min-h-[34px] items-center gap-2 border border-[#2E363E] bg-[#111417] px-2.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:bottom-4 sm:left-4 sm:px-3 sm:text-[9.5px]"
    >
      <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
      <span>
        Lab / A<span className="hidden sm:inline"> / Switchboard</span>
      </span>
    </a>
  );
}

export default LabBadge;
