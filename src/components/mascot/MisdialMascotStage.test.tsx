import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  MisdialMascotStage,
  type MisdialMascotStageProps,
} from "./MisdialMascotStage";

const render = (props: MisdialMascotStageProps = {}) =>
  renderToStaticMarkup(<MisdialMascotStage {...props} />);

describe("MisdialMascotStage server render", () => {
  it("emits a still image and never a video on the server", () => {
    const markup = render();

    expect(markup).toContain("<img");
    expect(markup).toContain(
      'src="/assets/mascot/rotary-04-plate-16x9.webp"',
    );
    expect(markup).not.toContain("<video");
    expect(markup).not.toContain("autoPlay");
    expect(markup).not.toContain("rotary-04-idle-960.mp4");
    expect(markup).not.toContain("rotary-04-idle-960-poster.webp");
  });

  it("keeps the image decorative and the media wrapper aria-hidden", () => {
    const markup = render();

    expect(markup).toMatch(/<img[^>]*alt=""/);
    expect(markup).toMatch(
      /<div[^>]*aria-hidden="true"[^>]*data-mascot-media="still"/,
    );
  });

  it("leaves the figure exposed so the caption stays readable", () => {
    const markup = render();
    const figure = markup.match(/<figure[^>]*>/)?.[0] ?? "";

    expect(figure).toContain('data-mascot-variant="plate"');
    expect(figure).toContain('data-mascot-state="idle"');
    expect(figure).not.toContain("aria-hidden");
    expect(markup).toContain("<figcaption");
    expect(markup).toContain("SERIES INSTRUMENT // ROTARY-04");
  });

  it("renders the plate as 16:9", () => {
    const markup = render({ variant: "plate" });

    expect(markup).toContain("aspect-[16/9]");
    expect(markup).toContain("object-cover");
  });

  it("renders motion=play as a blocked still because the server cannot inspect preferences", () => {
    const markup = render({ motion: "play" });

    expect(markup).not.toContain("<video");
    expect(markup).not.toContain("<button");
    expect(markup).toContain('data-mascot-state="blocked"');
  });

  it("never emits rounded-full", () => {
    expect(render()).not.toContain("rounded-full");
    expect(render({ variant: "colophon" })).not.toContain("rounded-full");
    expect(render({ motion: "play" })).not.toContain("rounded-full");
  });
});

describe("MisdialMascotStage caption", () => {
  it("defaults the plate caption to the series instrument tag", () => {
    expect(render()).toContain("SERIES INSTRUMENT // ROTARY-04");
  });

  it("uses the short ROTARY-04 fallback for the colophon", () => {
    const markup = render({ variant: "colophon" });

    expect(markup).toContain("ROTARY-04");
    expect(markup).not.toContain("SERIES INSTRUMENT");
  });

  it("accepts a caller caption", () => {
    const markup = render({ caption: "CALL 05 // ARCHIVE" });

    expect(markup).toContain("CALL 05 // ARCHIVE");
    expect(markup).not.toContain("SERIES INSTRUMENT");
  });

  it("hides the caption when caption is null", () => {
    expect(render({ caption: null })).not.toContain("<figcaption");
  });
});

describe("MisdialMascotStage colophon", () => {
  it("uses the 1:1 plate and never the video markup", () => {
    const markup = render({ variant: "colophon", motion: "play" });

    expect(markup).toContain(
      'src="/assets/mascot/rotary-04-plate-1x1.webp"',
    );
    expect(markup).toContain("aspect-square");
    expect(markup).not.toContain("<video");
    expect(markup).toContain('data-mascot-variant="colophon"');
    expect(markup).toContain('data-mascot-state="idle"');
  });
});

describe("MisdialMascotStage enabled", () => {
  it("renders nothing when disabled", () => {
    expect(render({ enabled: false })).toBe("");
  });

  it("honors a custom className on the figure", () => {
    const markup = render({ className: "my-mascot" });

    expect(markup).toMatch(/<figure[^>]*my-mascot/);
  });
});
