/**
 * Deploy preflight checks for Off by One.
 *
 * Pure and dependency free so the same rules can run in tests, in the
 * `npm run preflight` CLI and in CI. Every value is read from the caller so
 * this module never touches `process.env`.
 */

export interface DeployCheckInput {
  NODE_ENV?: string;
  PUBLIC_BASE_URL?: string;
  RELAY_WS_URL?: string;
  DATABASE_PATH?: string;
  SESSION_COOKIE_SECRET?: string;
  JUDGE_ACCESS_KEY?: string;
  JUDGE_PIN?: string;
  SIMULATION_MODE?: string;
  TWILIO_VALIDATE_SIGNATURE?: string;
}

export interface DeployCheckResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

const DEV_COOKIE_SECRET = "off-by-one-dev-cookie-secret";
const MIN_COOKIE_SECRET_LENGTH = 32;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const DEFAULT_PORT_PATTERN = /:443(?=[/?#]|$)/;

function read(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/**
 * Validates the public base URL and returns its host when one is available.
 */
function checkPublicBaseUrl(
  raw: string,
  errors: string[],
): string {
  if (!raw) {
    errors.push("PUBLIC_BASE_URL is required");
    return "";
  }

  if (raw.endsWith("/")) {
    errors.push("PUBLIC_BASE_URL must not end with a trailing slash");
  }

  if (!raw.startsWith("https://")) {
    errors.push("PUBLIC_BASE_URL must start with https://");
    return "";
  }

  if (DEFAULT_PORT_PATTERN.test(raw)) {
    errors.push("PUBLIC_BASE_URL must not include the default port :443");
  }

  const parsed = parseUrl(raw);

  if (!parsed) {
    errors.push("PUBLIC_BASE_URL is not a valid URL");
    return "";
  }

  const host = parsed.hostname.toLowerCase();

  if (LOCAL_HOSTS.has(host)) {
    errors.push("PUBLIC_BASE_URL must not target localhost or 127.0.0.1");
  }

  return host;
}

/**
 * Validates the relay WebSocket URL and returns its host when one is available.
 */
function checkRelayWsUrl(raw: string, errors: string[]): string {
  if (!raw) {
    errors.push("RELAY_WS_URL is required");
    return "";
  }

  if (!raw.startsWith("wss://")) {
    errors.push("RELAY_WS_URL must start with wss://");
    return "";
  }

  if (raw.endsWith("/")) {
    errors.push("RELAY_WS_URL must not end with a trailing slash");
    return "";
  }

  const parsed = parseUrl(raw);

  if (!parsed) {
    errors.push("RELAY_WS_URL is not a valid URL");
    return "";
  }

  if (!parsed.pathname.endsWith("/ws")) {
    errors.push("RELAY_WS_URL path must end with /ws");
  }

  return parsed.hostname.toLowerCase();
}

function checkSessionCookieSecret(raw: string, errors: string[]): void {
  if (!raw) {
    errors.push("SESSION_COOKIE_SECRET is required");
    return;
  }

  if (raw.length < MIN_COOKIE_SECRET_LENGTH) {
    errors.push(
      `SESSION_COOKIE_SECRET must be at least ${MIN_COOKIE_SECRET_LENGTH} characters`,
    );
  }

  if (raw === DEV_COOKIE_SECRET) {
    errors.push("SESSION_COOKIE_SECRET must not use the development default");
  }
}

function checkSimulationMode(raw: string, errors: string[], warnings: string[]): void {
  if (!raw) return;

  if (raw !== "0" && raw !== "1") {
    errors.push("SIMULATION_MODE must be 0 or 1 when set");
    return;
  }

  if (raw === "1") {
    warnings.push("SIMULATION_MODE=1 enables simulation mode in production");
  }
}

export function checkDeployEnv(env: DeployCheckInput): DeployCheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const publicBaseUrl = read(env.PUBLIC_BASE_URL);
  const relayWsUrl = read(env.RELAY_WS_URL);

  const publicHost = checkPublicBaseUrl(publicBaseUrl, errors);
  const relayHost = checkRelayWsUrl(relayWsUrl, errors);

  if (publicHost && relayHost && publicHost !== relayHost) {
    errors.push("PUBLIC_BASE_URL and RELAY_WS_URL hosts must match");
  }

  checkSessionCookieSecret(read(env.SESSION_COOKIE_SECRET), errors);

  const judgeAccessKey = read(env.JUDGE_ACCESS_KEY);
  const judgePin = read(env.JUDGE_PIN);

  if (!judgeAccessKey && !judgePin) {
    errors.push("JUDGE_ACCESS_KEY or JUDGE_PIN must be set");
  }

  const databasePath = read(env.DATABASE_PATH);

  if (!databasePath) {
    warnings.push("DATABASE_PATH is not set outside /data/");
  } else if (!databasePath.startsWith("/data/")) {
    warnings.push("DATABASE_PATH should point inside /data/");
  }

  if (read(env.NODE_ENV) !== "production") {
    warnings.push("NODE_ENV should be production for a deploy");
  }

  checkSimulationMode(read(env.SIMULATION_MODE), errors, warnings);

  if (read(env.TWILIO_VALIDATE_SIGNATURE) === "0") {
    warnings.push("TWILIO_VALIDATE_SIGNATURE=0 disables Twilio webhook validation");
  }

  const uniqueErrors = Array.from(new Set(errors));
  const uniqueWarnings = Array.from(new Set(warnings));

  return {
    ok: uniqueErrors.length === 0,
    errors: uniqueErrors,
    warnings: uniqueWarnings,
  };
}
