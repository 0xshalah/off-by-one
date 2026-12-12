/**
 * Latency telemetry for Off by One.
 *
 * Keeps a rolling in-process window of the last 200 samples and appends each
 * sample as one JSON line to `config.metricsPath`. Nothing touches the disk at
 * import time, so the relay and tests can import this module safely.
 */

import { appendFileSync } from "node:fs";
import { loadConfig } from "./config";
import type { LatencySample, LatencyStats } from "./types";

const WINDOW_SIZE = 200;

const samples: LatencySample[] = [];

export function __resetTelemetryForTests(): void {
  samples.length = 0;
}

function nearestRank(sorted: number[], percentile: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil((percentile / 100) * sorted.length);
  const index = Math.min(sorted.length - 1, Math.max(0, rank - 1));
  return sorted[index];
}

export function recordLatency(sample: LatencySample): void {
  samples.push(sample);
  if (samples.length > WINDOW_SIZE) {
    samples.splice(0, samples.length - WINDOW_SIZE);
  }

  try {
    const config = loadConfig();
    appendFileSync(config.metricsPath, `${JSON.stringify(sample)}\n`, "utf8");
  } catch {
    // Telemetry must never interrupt a live call.
  }
}

export function latencySnapshot(): LatencyStats {
  const totals = samples
    .map((sample) => sample.totalTurnMs)
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);

  const last = samples[samples.length - 1];

  return {
    p50: nearestRank(totals, 50),
    p95: nearestRank(totals, 95),
    count: samples.length,
    window: WINDOW_SIZE,
    lastUpdatedAt: last ? last.recordedAt : null,
  };
}

export function readRecentSamples(limit = WINDOW_SIZE): LatencySample[] {
  if (limit <= 0) return [];
  return samples.slice(-Math.floor(limit));
}
