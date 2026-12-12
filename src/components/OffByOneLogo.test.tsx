import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  OffByOneLogo,
  type OffByOneLogoTheme,
  type OffByOneLogoVariant,
} from "./OffByOneLogo";

const VARIANTS: OffByOneLogoVariant[] = [
  "icon",
  "compact",
  "horizontal",
  "stacked",
  "badge",
  "card",
];

const THEMES: OffByOneLogoTheme[] = ["dark", "light", "mono", "white"];

const render = (variant: OffByOneLogoVariant, props = {}) =>
  renderToStaticMarkup(<OffByOneLogo variant={variant} {...props} />);

describe("OffByOneLogo variants", () => {
  it("renders an svg for each of the six variants", () => {
    for (const variant of VARIANTS) {
      expect(render(variant)).toContain("<svg");
    }
  });

  it("icon exposes role=img with the default accessible label", () => {
    const markup = render("icon");

    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="Off by One: Serialized Voice Fiction"');
  });

  it("honors an ariaLabel override on icon, badge, and card", () => {
    for (const variant of ["icon", "badge", "card"] as const) {
      expect(render(variant, { ariaLabel: "Mira Halvorsen archive" })).toContain(
        'aria-label="Mira Halvorsen archive"',
      );
    }
  });

  it("badge renders a square plate with a 4px stroke and 6px corner radius", () => {
    const markup = render("badge");

    expect(markup).toContain('role="img"');
    expect(markup).toContain('width="312"');
    expect(markup).toContain('height="312"');
    expect(markup).toContain('rx="6"');
    expect(markup).toContain('stroke-width="4"');
    expect(markup).toContain('fill="#111417"');
    expect(markup).toContain('stroke="#262C33"');
  });

  it("badge scales the same mark geometry to 0.72 of the plate", () => {
    const markup = render("badge");

    expect(markup).toContain(
      'transform="translate(160,160) scale(0.72) translate(-160,-160)"',
    );
    expect(markup).toContain("M 142.00,52.28 A 116.00,116.00 0 1,0");
  });

  it("badge uses the light plate palette and ink-only mono palette", () => {
    const light = render("badge", { theme: "light" });
    expect(light).toContain('fill="#EFECE6"');
    expect(light).toContain('stroke="#D6D1C7"');
    expect(light).toContain('fill="#111417"');

    const mono = render("badge", { theme: "mono" });
    expect(mono).toContain('fill="transparent"');
    expect(mono).not.toContain("#C85A32");
  });

  it("badge respects the size prop as the square plate size", () => {
    expect(render("badge", { size: 64 })).toContain('width="64"');
    expect(render("badge", { size: 64 })).toContain('height="64"');
  });

  it("card renders the wordmark and subtitle with role=img", () => {
    const markup = render("card");

    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="Off by One: Five Calls, One Memory"');
    expect(markup).toMatch(/>\s*Off by One\s*</);
    expect(markup).toMatch(/>\s*FIVE CALLS \/ ONE MEMORY\s*</);
    expect(markup).toContain('fill="#111417"');
    expect(markup).toContain('stroke="#262C33"');
    expect(markup).toContain('fill="#C85A32"');
  });

  it("card keeps the 3:1 aspect ratio at any size", () => {
    const regular = render("card", { size: 160 });
    expect(regular).toContain('width="960"');
    expect(regular).toContain('height="320"');

    const small = render("card", { size: 40 });
    expect(small).toContain('width="240"');
    expect(small).toContain('height="80"');
  });

  it("card hides the subtitle when showSubtitle is false", () => {
    const markup = render("card", { showSubtitle: false });

    expect(markup).toMatch(/>\s*Off by One\s*</);
    expect(markup).not.toContain("FIVE CALLS / ONE MEMORY");
  });

  it("keeps the old lockup behavior: compact hides, horizontal shows subtitle", () => {
    expect(render("compact")).not.toContain("FIVE CALLS / ONE MEMORY");
    expect(render("horizontal")).toContain("FIVE CALLS / ONE MEMORY");
    expect(render("stacked")).toContain("FIVE CALLS / ONE MEMORY");
  });

  it("still renders compact, horizontal, and stacked lockups", () => {
    for (const variant of ["compact", "horizontal", "stacked"] as const) {
      const markup = render(variant);
      expect(markup).toContain("obo-lockup");
      expect(markup).toContain("Off by One");
    }
  });

  it("never emits rounded-full for any variant or theme", () => {
    for (const variant of VARIANTS) {
      for (const theme of THEMES) {
        expect(render(variant, { theme })).not.toContain("rounded-full");
      }
    }
  });
});
