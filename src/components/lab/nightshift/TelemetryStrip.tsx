import { MeterBar, StatusSquare } from "./ConsolePrimitives";

const TELEMETRY = [
  {
    label: "LLM TTFT",
    value: "380",
    unit: "ms",
    detail: "Gemini 2.5 Flash",
    meter: 21,
  },
  {
    label: "TTS first byte",
    value: "210",
    unit: "ms",
    detail: "ElevenLabs Flash v2.5",
    meter: 12,
  },
  {
    label: "Total turn / p50",
    value: "820",
    unit: "ms",
    detail: "Median sample",
    meter: 46,
  },
  {
    label: "Total turn / p95",
    value: "1,480",
    unit: "ms",
    detail: "Tail sample",
    meter: 82,
  },
] as const;

/**
 * Sample latency strip. The values mirror the sample judge readout; the note
 * makes clear that live p50/p95 only exist inside an active judge session.
 */
export function TelemetryStrip() {
  return (
    <section
      id="telemetry"
      aria-labelledby="telemetry-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-6 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              05 // Telemetry // Sample only
            </p>
            <h2
              id="telemetry-heading"
              className="mt-2 font-serif text-3xl leading-tight tracking-[-0.01em] text-[#EFECE6] sm:text-4xl"
            >
              The turn, measured.
            </h2>
          </div>
          <p className="max-w-[500px] font-display text-sm leading-relaxed text-[#A6B0B9]">
            Illustrative numbers from the sample judge readout. Live p50 and
            p95 are recorded only while a real session is running.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-px bg-[#262C33] sm:grid-cols-2 lg:grid-cols-4">
          {TELEMETRY.map((item) => (
            <div key={item.label} className="bg-[#13171B] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  {item.label}
                </p>
                <StatusSquare tone="pending" />
              </div>
              <p className="mt-3 font-mono text-[30px] leading-none tracking-[-0.03em] tabular-nums text-[#EFECE6]">
                {item.value}
                <span className="ml-1 text-[11px] font-normal tracking-normal text-[#A6B0B9]">
                  {item.unit}
                </span>
              </p>
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8792]">
                {item.detail}
              </p>
              <div className="mt-4">
                <MeterBar value={item.meter} />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262C33] bg-[#1B2228] px-5 py-2.5 sm:px-8 lg:px-10">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#A6B0B9]">
            Sample telemetry / not a measurement of your call
          </p>
          <a
            href="/judge"
            className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#E8845E] transition-colors hover:text-[#D6D1C7] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
          >
            Inspect live readout -&gt;
          </a>
        </div>
      </div>
    </section>
  );
}

export default TelemetryStrip;
