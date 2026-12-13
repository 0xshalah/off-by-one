import { describe, expect, it } from "vitest";
import {
  checkDeployEnv,
  type DeployCheckInput,
} from "./deploy-preflight";

const DEV_COOKIE_SECRET = "off-by-one-dev-cookie-secret";

function validEnv(overrides: Partial<DeployCheckInput> = {}): DeployCheckInput {
  return {
    NODE_ENV: "production",
    PUBLIC_BASE_URL: "https://off-by-one.example.com",
    RELAY_WS_URL: "wss://off-by-one.example.com/ws",
    DATABASE_PATH: "/data/off-by-one.db",
    SESSION_COOKIE_SECRET: "0123456789abcdef0123456789abcdef",
    JUDGE_ACCESS_KEY: "judge-access-key",
    SIMULATION_MODE: "0",
    TWILIO_VALIDATE_SIGNATURE: "1",
    ...overrides,
  };
}

describe("checkDeployEnv valid configuration", () => {
  it("passes a complete production environment", () => {
    const result = checkDeployEnv(validEnv());

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("accepts JUDGE_PIN when JUDGE_ACCESS_KEY is empty", () => {
    const result = checkDeployEnv(
      validEnv({ JUDGE_ACCESS_KEY: "", JUDGE_PIN: "legacy-pin" }),
    );

    expect(result.ok).toBe(true);
  });
});

describe("checkDeployEnv PUBLIC_BASE_URL", () => {
  it("rejects an http URL", () => {
    const result = checkDeployEnv(
      validEnv({ PUBLIC_BASE_URL: "http://off-by-one.example.com" }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes("https://"))).toBe(true);
  });

  it("rejects a trailing slash", () => {
    const result = checkDeployEnv(
      validEnv({ PUBLIC_BASE_URL: "https://off-by-one.example.com/" }),
    );

    expect(result.ok).toBe(false);
    expect(
      result.errors.some((error) => error.includes("trailing slash")),
    ).toBe(true);
  });

  it("rejects the default port :443", () => {
    const result = checkDeployEnv(
      validEnv({ PUBLIC_BASE_URL: "https://off-by-one.example.com:443" }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes(":443"))).toBe(true);
  });

  it("rejects localhost", () => {
    const result = checkDeployEnv(
      validEnv({ PUBLIC_BASE_URL: "https://localhost:3000" }),
    );

    expect(result.ok).toBe(false);
    expect(
      result.errors.some((error) => error.includes("localhost")),
    ).toBe(true);
  });

  it("rejects 127.0.0.1", () => {
    const result = checkDeployEnv(
      validEnv({ PUBLIC_BASE_URL: "https://127.0.0.1:3000" }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes("127.0.0.1"))).toBe(
      true,
    );
  });
});

describe("checkDeployEnv RELAY_WS_URL", () => {
  it("rejects a ws URL", () => {
    const result = checkDeployEnv(
      validEnv({ RELAY_WS_URL: "ws://off-by-one.example.com/ws" }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes("wss://"))).toBe(true);
  });

  it("rejects a path that does not end with /ws", () => {
    const result = checkDeployEnv(
      validEnv({ RELAY_WS_URL: "wss://off-by-one.example.com/socket" }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes("/ws"))).toBe(true);
  });

  it("rejects a trailing slash", () => {
    const result = checkDeployEnv(
      validEnv({ RELAY_WS_URL: "wss://off-by-one.example.com/ws/" }),
    );

    expect(result.ok).toBe(false);
    expect(
      result.errors.some((error) => error.includes("trailing slash")),
    ).toBe(true);
  });
});

describe("checkDeployEnv host matching", () => {
  it("rejects mismatched hosts", () => {
    const result = checkDeployEnv(
      validEnv({ RELAY_WS_URL: "wss://relay.example.com/ws" }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes("hosts"))).toBe(true);
  });
});

describe("checkDeployEnv SESSION_COOKIE_SECRET", () => {
  it("rejects a secret shorter than 32 characters", () => {
    const result = checkDeployEnv(
      validEnv({ SESSION_COOKIE_SECRET: "too-short" }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.includes("32"))).toBe(true);
  });

  it("rejects the development default", () => {
    const result = checkDeployEnv(
      validEnv({ SESSION_COOKIE_SECRET: DEV_COOKIE_SECRET }),
    );

    expect(result.ok).toBe(false);
    expect(
      result.errors.some((error) => error.includes("development default")),
    ).toBe(true);
  });

  it("rejects a missing secret", () => {
    const result = checkDeployEnv(
      validEnv({ SESSION_COOKIE_SECRET: undefined }),
    );

    expect(result.ok).toBe(false);
    expect(
      result.errors.some((error) => error.includes("SESSION_COOKIE_SECRET")),
    ).toBe(true);
  });
});

describe("checkDeployEnv judge access", () => {
  it("rejects a missing judge key and pin", () => {
    const result = checkDeployEnv(
      validEnv({ JUDGE_ACCESS_KEY: undefined, JUDGE_PIN: undefined }),
    );

    expect(result.ok).toBe(false);
    expect(
      result.errors.some((error) => error.includes("JUDGE_ACCESS_KEY")),
    ).toBe(true);
  });

  it("rejects whitespace only judge credentials", () => {
    const result = checkDeployEnv(
      validEnv({ JUDGE_ACCESS_KEY: "   ", JUDGE_PIN: "  " }),
    );

    expect(result.ok).toBe(false);
  });
});

describe("checkDeployEnv warnings", () => {
  it("warns when DATABASE_PATH is missing", () => {
    const result = checkDeployEnv(validEnv({ DATABASE_PATH: undefined }));

    expect(result.ok).toBe(true);
    expect(result.warnings.some((warn) => warn.includes("DATABASE_PATH"))).toBe(
      true,
    );
  });

  it("warns when DATABASE_PATH is outside /data/", () => {
    const result = checkDeployEnv(
      validEnv({ DATABASE_PATH: "./data/off-by-one.db" }),
    );

    expect(result.ok).toBe(true);
    expect(result.warnings).toHaveLength(1);
  });

  it("warns when NODE_ENV is not production", () => {
    const result = checkDeployEnv(validEnv({ NODE_ENV: "development" }));

    expect(result.ok).toBe(true);
    expect(result.warnings.some((warn) => warn.includes("NODE_ENV"))).toBe(true);
  });

  it("warns when SIMULATION_MODE=1", () => {
    const result = checkDeployEnv(validEnv({ SIMULATION_MODE: "1" }));

    expect(result.ok).toBe(true);
    expect(
      result.warnings.some((warn) => warn.includes("SIMULATION_MODE")),
    ).toBe(true);
  });

  it("warns when TWILIO_VALIDATE_SIGNATURE=0", () => {
    const result = checkDeployEnv(
      validEnv({ TWILIO_VALIDATE_SIGNATURE: "0" }),
    );

    expect(result.ok).toBe(true);
    expect(
      result.warnings.some((warn) => warn.includes("TWILIO_VALIDATE_SIGNATURE")),
    ).toBe(true);
  });
});

describe("checkDeployEnv SIMULATION_MODE", () => {
  it("rejects a value other than 0 or 1", () => {
    const result = checkDeployEnv(validEnv({ SIMULATION_MODE: "true" }));

    expect(result.ok).toBe(false);
    expect(
      result.errors.some((error) => error.includes("SIMULATION_MODE")),
    ).toBe(true);
  });

  it("ignores an unset value", () => {
    const result = checkDeployEnv(validEnv({ SIMULATION_MODE: undefined }));

    expect(result.ok).toBe(true);
  });
});
