import { describe, expect, it } from "vitest";
import {
  ATTACK_PER_FRAME,
  MIN_VISIBLE_SCALE,
  RELEASE_PER_FRAME,
  barScale,
  smoothMeterLevel,
  toMeterUnit,
} from "./signal-level";

describe("toMeterUnit", () => {
  it("clamps values below zero and above one", () => {
    expect(toMeterUnit(-1)).toBe(0);
    expect(toMeterUnit(-0.001)).toBe(0);
    expect(toMeterUnit(1.5)).toBe(1);
    expect(toMeterUnit(100)).toBe(1);
  });

  it("passes finite in-range values through", () => {
    expect(toMeterUnit(0)).toBe(0);
    expect(toMeterUnit(0.42)).toBe(0.42);
    expect(toMeterUnit(1)).toBe(1);
  });

  it("treats non-finite input honestly", () => {
    expect(toMeterUnit(Number.NaN)).toBe(0);
    expect(toMeterUnit(Number.POSITIVE_INFINITY)).toBe(1);
    expect(toMeterUnit(Number.NEGATIVE_INFINITY)).toBe(0);
  });
});

describe("smoothMeterLevel", () => {
  it("uses attack when the target is rising", () => {
    expect(smoothMeterLevel(0, 1)).toBeCloseTo(ATTACK_PER_FRAME, 10);
    expect(smoothMeterLevel(0.2, 0.8, 0.25, 0.5)).toBeCloseTo(0.35, 10);
  });

  it("uses release when the target is falling", () => {
    expect(smoothMeterLevel(1, 0)).toBeCloseTo(1 - RELEASE_PER_FRAME, 10);
    expect(smoothMeterLevel(0.8, 0.2, 0.25, 0.5)).toBeCloseTo(0.5, 10);
  });

  it("holds steady when the target equals the current level", () => {
    expect(smoothMeterLevel(0.3, 0.3)).toBeCloseTo(0.3, 10);
    expect(smoothMeterLevel(0, 0)).toBe(0);
    expect(smoothMeterLevel(1, 1)).toBe(1);
  });

  it("clamps out-of-range inputs and coefficients", () => {
    expect(smoothMeterLevel(-2, 2)).toBeCloseTo(ATTACK_PER_FRAME, 10);
    expect(smoothMeterLevel(2, -2)).toBeCloseTo(1 - RELEASE_PER_FRAME, 10);
    expect(smoothMeterLevel(0, 1, 4, 4)).toBe(1);
    expect(smoothMeterLevel(1, 0, -1, -1)).toBe(1);
  });
});

describe("barScale", () => {
  it("multiplies the static base by the live level", () => {
    expect(barScale(50, 0.5)).toBeCloseTo(0.25, 10);
    expect(barScale(14, 1)).toBeCloseTo(0.14, 10);
  });

  it("keeps a minimum visible scale at zero", () => {
    expect(barScale(50, 0)).toBe(MIN_VISIBLE_SCALE);
    expect(barScale(0, 0)).toBe(MIN_VISIBLE_SCALE);
  });

  it("caps at full height", () => {
    expect(barScale(100, 1)).toBe(1);
    expect(barScale(120, 1)).toBe(1);
    expect(barScale(100, 2)).toBe(1);
  });
});
