"use client";

export type EndingKey = "high" | "middle" | "low";
export type TrustZone = "LOW" | "MIDDLE" | "HIGH";

export interface EndingOption {
  key: EndingKey;
  label: string;
  condition: string;
  title: string;
  trust: number;
}

interface TrustDialProps {
  value: number;
  zone: TrustZone;
  callLabel: string;
  endings: EndingOption[];
  activeEnding: EndingKey;
  onSelectEnding: (key: EndingKey) => void;
}

const TICKS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

const ZONE_LABEL: Record<TrustZone, string> = {
  LOW: "LOW",
  MIDDLE: "MIDDLE",
  HIGH: "HIGH",
};

export function TrustDial({
  value,
  zone,
  callLabel,
  endings,
  activeEnding,
  onSelectEnding,
}: TrustDialProps) {
  const active = endings.find((ending) => ending.key === activeEnding) ?? endings[0];

  return (
    <section
      aria-labelledby="trust-dial-heading"
      className="border-t border-[#262C33] bg-[#111417] px-5 pb-4 pt-4 sm:px-6 lg:border-t lg:px-5 lg:pb-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="trust-dial-heading"
          className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-[#A6B0B9]"
        >
          Mira&apos;s trust
        </h2>
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
          {callLabel}
        </span>
      </div>

      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-1.5">
          <span className="font-serif text-[58px] leading-[0.8] tracking-[-0.04em] text-[#EFECE6]">
            {value}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#A6B0B9]">
            / 100
          </span>
        </p>

        <p className="border border-[#3C4650] px-2 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-[#EFECE6]">
          {ZONE_LABEL[zone]}
        </p>
      </div>

      <div
        role="meter"
        aria-label={`Mira's trust during ${callLabel}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${value} of 100, ${zone.toLowerCase()} zone`}
        className="relative mt-5 h-14"
      >
        {/* Zone band: 0-40 low, 40-70 middle, 70-100 high. Sharp blocks only. */}
        <div aria-hidden="true" className="absolute inset-x-0 top-[30px] h-[3px]">
          <span className="absolute inset-y-0 left-0 w-[40%] bg-[#262C33]" />
          <span className="absolute inset-y-0 left-[40%] w-[30%] bg-[#2E363E]" />
          <span className="absolute inset-y-0 left-[70%] w-[30%] bg-[#3C4650]" />
        </div>

        {TICKS.map((tick) => {
          const isThreshold = tick === 40 || tick === 70;
          return (
            <span
              key={tick}
              aria-hidden="true"
              style={tick === 100 ? { right: 0 } : { left: `${tick}%` }}
              className={`absolute top-[20px] w-px ${
                isThreshold ? "h-[17px] bg-[#A6B0B9]" : "h-[11px] bg-[#3C4650]"
              }`}
            />
          );
        })}

        {/* Moving marker: a tick with a square head, never a dot. */}
        <span
          aria-hidden="true"
          style={{ left: `${value}%` }}
          className="absolute top-0 block h-[34px] w-[2px] -translate-x-px bg-[#C85A32] transition-[left] duration-500 ease-swiss motion-reduce:transition-none"
        >
          <span className="absolute -left-[3px] top-0 block h-2 w-2 bg-[#C85A32]" />
        </span>

        <span
          aria-hidden="true"
          className="absolute top-[38px] left-[40%] -translate-x-1/2 font-mono text-[9px] text-[#A6B0B9]"
        >
          40
        </span>
        <span
          aria-hidden="true"
          className="absolute top-[38px] left-[70%] -translate-x-1/2 font-mono text-[9px] text-[#A6B0B9]"
        >
          70
        </span>
        <span
          aria-hidden="true"
          className="absolute top-[38px] right-0 font-mono text-[9px] text-[#7C8792]"
        >
          100
        </span>
        <span
          aria-hidden="true"
          className="absolute top-[38px] left-0 font-mono text-[9px] text-[#7C8792]"
        >
          0
        </span>
      </div>

      <div className="grid grid-cols-[40fr_30fr_30fr] border-t border-[#262C33] pt-2 font-mono text-[9px] uppercase tracking-[0.12em]">
        <span className={zone === "LOW" ? "text-[#E8845E]" : "text-[#7C8792]"}>Low</span>
        <span
          className={`border-l border-[#262C33] pl-2 ${
            zone === "MIDDLE" ? "text-[#E8845E]" : "text-[#7C8792]"
          }`}
        >
          Middle
        </span>
        <span
          className={`border-l border-[#262C33] pl-2 ${
            zone === "HIGH" ? "text-[#E8845E]" : "text-[#7C8792]"
          }`}
        >
          High
        </span>
      </div>

      <div className="mt-4 border-t border-[#262C33] pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-[#A6B0B9]">
            How it ends
          </h3>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-[#7C8792]">
            Call 05
          </span>
        </div>

        <div
          role="group"
          aria-label="Call 05 ending branches"
          className="mt-2 grid grid-cols-3 gap-px bg-[#262C33]"
        >
          {endings.map((ending) => {
            const selected = ending.key === activeEnding;
            return (
              <button
                key={ending.key}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectEnding(ending.key)}
                className={`relative min-h-[54px] px-2 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] ${
                  selected
                    ? "bg-[#1B2228] text-[#EFECE6]"
                    : "bg-[#111417] text-[#A6B0B9] hover:bg-[#13171B]"
                }`}
              >
                {selected ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                  />
                ) : null}
                <span className="block font-mono text-[9px] font-medium uppercase tracking-[0.12em]">
                  {ending.label}
                </span>
                <span className="mt-1 block font-mono text-[8.5px] leading-[1.35] text-[#A6B0B9]">
                  {ending.condition}
                </span>
                <span className="mt-1 block font-mono text-[8.5px] leading-none text-[#A6B0B9]">
                  FINAL {ending.trust}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-2 font-display text-[11px] leading-[1.4] text-[#A6B0B9]">
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#E8845E]">
            CALL 05 /{" "}
          </span>
          {active.title}.
        </p>
      </div>
    </section>
  );
}

export default TrustDial;
