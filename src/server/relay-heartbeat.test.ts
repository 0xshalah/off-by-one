/**
 * Heartbeat coverage for the standalone relay.
 *
 * The real interval is 25s, so the test injects a 50ms heartbeat and asserts
 * that a connected judge socket receives a protocol ping. Nothing leaves
 * localhost and the server is closed before the test returns.
 */

import { createServer } from "node:net";
import { describe, expect, it } from "vitest";
import WebSocket from "ws";

import { startRelay } from "./relay";

type RelayServer = ReturnType<typeof startRelay>;

function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const probe = createServer();
    probe.once("error", fail);
    probe.once("listening", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => done(port));
    });
    probe.listen(0, "127.0.0.1");
  });
}

function waitForListening(server: RelayServer): Promise<void> {
  if (server.address()) return Promise.resolve();
  return new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error("relay did not start listening")), 5_000);
    server.once("listening", () => {
      clearTimeout(timer);
      done();
    });
    server.once("error", (error) => {
      clearTimeout(timer);
      fail(error);
    });
  });
}

function waitForOpen(socket: WebSocket): Promise<void> {
  return new Promise((done, fail) => {
    socket.once("open", () => done());
    socket.once("error", (error) => fail(error));
  });
}

function waitForPing(socket: WebSocket, timeoutMs: number): Promise<string> {
  return new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error("no ping received")), timeoutMs);
    socket.once("ping", () => {
      clearTimeout(timer);
      done("ping");
    });
  });
}

describe("relay heartbeat", () => {
  it("pings connected judge sockets", async () => {
    const port = await freePort();
    const server = startRelay(port, { heartbeatMs: 50 });
    let socket: WebSocket | null = null;

    try {
      await waitForListening(server);
      socket = new WebSocket(`ws://127.0.0.1:${port}/?role=judge`);
      await waitForOpen(socket);

      await expect(waitForPing(socket, 2_000)).resolves.toBe("ping");
    } finally {
      if (socket) {
        socket.removeAllListeners();
        try {
          socket.close();
        } catch {
          // already closed
        }
      }
      await new Promise<void>((done) => {
        const timer = setTimeout(done, 1_000);
        timer.unref();
        server.close(() => {
          clearTimeout(timer);
          done();
        });
      });
    }
  });
});
