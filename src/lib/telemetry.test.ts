import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  __resetTelemetryForTests,
  latencySnapshot,
  readRecentSamples,
  recordLatency,
} from "./telemetry";
import type { LatencySample } from "./types";

let metricsDir = "";
let metricsPath = "";
let originalMetricsPath: string | undefined;

function makeSample(totalTurnMs: number, index = 0): LatencySample {
  return {
    sessionKey: "client:web_telemetry",
    chapter: 1,
    ttftMs: 300,
    ttsFirstByteMs: 200,
    totalTurnMs,
    provider: "mock",
    recordedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
  };
}

beforeAll(() => {
  metricsDir = mkdtempSync(join(tmpdir(), "off-by-one-metrics-"));
  metricsPath = join(metricsDir, "metrics.jsonl");
  originalMetricsPath = process.env.METRICS_PATH;
  process.env.METRICS_PATH = metricsPath;
});

beforeEach(() => {
  __resetTelemetryForTests();
});

afterAll(() => {
  __resetTelemetryForTests();
  if (originalMetricsPath === undefined) {
    delete process.env.METRICS_PATH;
  } else {
    process.env.METRICS_PATH = originalMetricsPath;
  }
  rmSync(metricsDir, { recursive: true, force: true });
});

describe("latencySnapshot", () => {
  it("returns an empty snapshot before any sample", () => {
    expect(latencySnapshot()).toEqual({
      p50: 0,
      p95: 0,
      count: 0,
      window: 200,
      lastUpdatedAt: null,
    });
  });

  it("uses nearest rank percentiles on a small window", () => {
    recordLatency(makeSample(10));
    recordLatency(makeSample(20));
    recordLatency(makeSample(30));
    recordLatency(makeSample(40));

    const snapshot = latencySnapshot();
    expect(snapshot.count).toBe(4);
    expect(snapshot.window).toBe(200);
    expect(snapshot.p50).toBe(20);
    expect(snapshot.p95).toBe(40);
    expect(snapshot.lastUpdatedAt).toBe(makeSample(40).recordedAt);
  });

  it("returns the only sample for both percentiles", () => {
    recordLatency(makeSample(850));
    const snapshot = latencySnapshot();
    expect(snapshot.p50).toBe(850);
    expect(snapshot.p95).toBe(850);
    expect(snapshot.count).toBe(1);
  });

  it("sorts unordered samples before ranking", () => {
    for (const value of [500, 100, 900, 300, 200]) {
      recordLatency(makeSample(value));
    }
    const snapshot = latencySnapshot();
    expect(snapshot.p50).toBe(300);
    expect(snapshot.p95).toBe(900);
  });

  it("keeps only the last 200 samples", () => {
    for (let i = 0; i < 205; i += 1) {
      recordLatency(makeSample(i + 1, i));
    }

    const snapshot = latencySnapshot();
    expect(snapshot.count).toBe(200);
    expect(snapshot.p50).toBe(105);
    expect(snapshot.p95).toBe(195);

    const recent = readRecentSamples(3);
    expect(recent.map((sample) => sample.totalTurnMs)).toEqual([203, 204, 205]);
  });
});

describe("readRecentSamples", () => {
  it("returns samples in chronological order and honors the limit", () => {
    recordLatency(makeSample(100));
    recordLatency(makeSample(200));
    recordLatency(makeSample(300));

    expect(readRecentSamples(2).map((sample) => sample.totalTurnMs)).toEqual([200, 300]);
    expect(readRecentSamples(0)).toEqual([]);
    expect(readRecentSamples()).toHaveLength(3);
  });
});

describe("JSONL persistence", () => {
  it("appends one parseable JSON line per sample", () => {
    const filePath = join(metricsDir, "append.jsonl");
    process.env.METRICS_PATH = filePath;

    expect(() => recordLatency(makeSample(1234, 7))).not.toThrow();

    const lines = readFileSync(filePath, "utf8").trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toMatchObject({
      sessionKey: "client:web_telemetry",
      totalTurnMs: 1234,
    });
  });

  it("does not throw when the metrics directory does not exist yet", () => {
    const nestedPath = join(metricsDir, "nested", "deeper", "metrics.jsonl");
    process.env.METRICS_PATH = nestedPath;

    expect(() => recordLatency(makeSample(750))).not.toThrow();
    expect(existsSync(nestedPath)).toBe(true);
  });
});
