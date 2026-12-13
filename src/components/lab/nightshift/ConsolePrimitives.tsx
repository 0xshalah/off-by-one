export type StatusTone = "live" | "pending" | "passed" | "idle";

const TONE_CLASS: Record<StatusTone, string> = {
  live: "bg-[#E8845E]",
  pending: "bg-[#C85A32]",
  passed: "bg-[#D6D1C7]",
  idle: "bg-[#3C4650]",
};

/**
 * Console status lamp. Always a 7px square: the board uses geometry, not glow.
 */
export function StatusSquare({
  tone = "idle",
  className = "",
}: {
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-[7px] w-[7px] shrink-0 rounded-none ${TONE_CLASS[tone]} ${className}`}
    />
  );
}

export type MeterTone = "accent" | "arch" | "muted";

const METER_CLASS: Record<MeterTone, string> = {
  accent: "bg-[#C85A32]",
  arch: "bg-[#D6D1C7]",
  muted: "bg-[#7C8792]",
};

/**
 * Flat 3px telemetry meter. Width is a clamped percentage of the track.
 */
export function MeterBar({
  value,
  tone = "accent",
}: {
  value: number;
  tone?: MeterTone;
}) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <span
      aria-hidden="true"
      className="block h-[3px] w-full rounded-none bg-[#262C33]"
    >
      <span
        className={`block h-full rounded-none ${METER_CLASS[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </span>
  );
}
