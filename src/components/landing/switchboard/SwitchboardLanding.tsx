import { SwitchboardHeader } from "@/components/landing/switchboard/SwitchboardHeader";
import { SwitchboardHero } from "@/components/landing/switchboard/SwitchboardHero";
import { ChapterAtlas } from "@/components/landing/switchboard/ChapterAtlas";
import { ProcessSection } from "@/components/landing/switchboard/ProcessSection";
import { EndingsSection } from "@/components/landing/switchboard/EndingsSection";
import { ProofSection } from "@/components/landing/switchboard/ProofSection";
import { FaqSection } from "@/components/landing/switchboard/FaqSection";
import { ClosingSection } from "@/components/landing/switchboard/ClosingSection";
import { SwitchboardFooter } from "@/components/landing/switchboard/SwitchboardFooter";
import { LabBadge } from "@/components/landing/switchboard/LabBadge";

export interface SwitchboardLandingProps {
  /**
   * Lab mode keeps the variant badge and the lab index link. The production
   * / route renders the same page without those affordances.
   */
  lab?: boolean;
}

export function SwitchboardLanding({ lab = false }: SwitchboardLandingProps) {
  return (
    <div id="top" className="min-h-screen bg-[#111417] text-[#EFECE6]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:min-h-[40px] focus:items-center focus:border focus:border-obo-terracotta-aa focus:bg-obo-terracotta-aa focus:px-4 focus:font-mono focus:text-[10px] focus:uppercase focus:tracking-[0.12em] focus:text-obo-paper focus:outline-2 focus:outline-offset-2 focus:outline-obo-paper"
      >
        Skip to content
      </a>

      <SwitchboardHeader />

      <main id="main" tabIndex={-1}>
        <SwitchboardHero />
        <ChapterAtlas />
        <ProcessSection />
        <EndingsSection />
        <ProofSection />
        <FaqSection />
        <ClosingSection />
      </main>

      <SwitchboardFooter lab={lab} />
      {lab ? <LabBadge /> : null}
    </div>
  );
}

export default SwitchboardLanding;
