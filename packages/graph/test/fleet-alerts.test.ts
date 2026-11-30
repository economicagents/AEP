/**
 * Unit tests for getFleetAlerts.
 * Uses better-sqlite3 when available; falls back to sql.js otherwise.
 */

import { mkdtempSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import initSqlJs from "sql.js";
import { getFleetAlerts } from "../src/fleet-alerts.js";
import { closeDatabase, setSqlJsFallback } from "../src/store.js";

const SQL = await initSqlJs();
setSqlJsFallback(SQL);

const ADDR_A = "0x1111111111111111111111111111111111111111";

describe("getFleetAlerts", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "aep-fleet-alerts-test-"));
  });

  afterEach(() => {
    closeDatabase();
    try {
      rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it("returns [] for empty account addresses", async () => {
    const result = await getFleetAlerts(tmpDir, "https://sepolia.base.org", []);
    expect(result).toEqual([]);
  });

  it("throws when rpcUrl is empty", async () => {
    await expect(
      getFleetAlerts(tmpDir, "", [ADDR_A])
    ).rejects.toThrow("getFleetAlerts requires a non-empty rpcUrl");
  });

  it("returns [] when all account addresses are invalid", async () => {
    const result = await getFleetAlerts(tmpDir, "https://sepolia.base.org", [
      "not-an-address",
      "0xinvalid",
    ]);
    expect(result).toEqual([]);
  });

});
