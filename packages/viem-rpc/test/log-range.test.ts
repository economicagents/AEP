import { describe, expect, it } from "vitest";
import { ethGetLogsLimit, forLogRange } from "../src/index.js";

describe("forLogRange", () => {
  it("reads a range the endpoint accepts in one request", async () => {
    const calls: Array<[bigint, bigint]> = [];
    const seen: bigint[] = [];
    await forLogRange(
      async (from, to) => {
        calls.push([from, to]);
        return [from, to];
      },
      10n,
      20n,
      (logs) => {
        seen.push(...logs);
      },
    );
    expect(calls).toEqual([[10n, 20n]]);
    expect(seen).toEqual([10n, 20n]);
  });

  it("shrinks to the span the endpoint advertises and does not overlap", async () => {
    const calls: Array<[bigint, bigint]> = [];
    await forLogRange(
      async (from, to) => {
        calls.push([from, to]);
        if (to - from > 199n) {
          throw new Error("eth_getLogs is limited to a 200 range");
        }
        return [from];
      },
      0n,
      500n,
      () => {},
    );
    expect(calls[0]).toEqual([0n, 500n]);
    expect(calls.slice(1).every(([from, to]) => to - from <= 199n)).toBe(true);
    for (let i = 1; i < calls.length - 1; i++) {
      expect(calls[i + 1][0]).toBe(calls[i][1] + 1n);
    }
    expect(calls.at(-1)?.[1]).toBe(500n);
  });

  it("rethrows errors that are not a range cap", async () => {
    await expect(
      forLogRange(
        async () => {
          throw new Error("header not found");
        },
        1n,
        5n,
        () => {},
      ),
    ).rejects.toThrow("header not found");
  });
});

describe("ethGetLogsLimit", () => {
  it("reads the span from a viem-shaped error", () => {
    expect(
      ethGetLogsLimit({ details: "eth_getLogs is limited to a 200 range" }),
    ).toBe(199n);
    expect(ethGetLogsLimit(new Error("nonce too low"))).toBeNull();
  });
});
