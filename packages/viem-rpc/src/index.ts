/**
 * Shared viem transport for JSON-RPC URLs (HTTPS or WSS).
 * Used by @economicagents/sdk, @economicagents/graph, indexer, monitor.
 */

import { http, webSocket, type Transport } from "viem";

const RANGE_LIMIT = /limited to (?:a )?(\d+)(?:-block)? range/i;

function errorText(error: unknown): string {
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null) {
    const record = error as { message?: unknown; details?: unknown; shortMessage?: unknown };
    return [record.details, record.message, record.shortMessage]
      .filter((value) => typeof value === "string")
      .join(" ");
  }
  return String(error);
}

/** Inclusive span an eth_getLogs endpoint will accept, or null if this is not a range-cap error. */
export function ethGetLogsLimit(error: unknown): bigint | null {
  const match = RANGE_LIMIT.exec(errorText(error));
  if (!match) return null;
  const limit = BigInt(match[1]);
  return limit > 1n ? limit - 1n : null;
}

/**
 * Walk [fromBlock, toBlock] with eth_getLogs. The first attempt uses the whole
 * range. If the endpoint rejects it, later attempts use the span it advertised.
 */
export async function forLogRange<T>(
  fetchRange: (fromBlock: bigint, toBlock: bigint) => Promise<T[]>,
  fromBlock: bigint,
  toBlock: bigint,
  handle: (logs: T[], toBlock: bigint) => void | Promise<void>,
): Promise<void> {
  if (fromBlock > toBlock) return;
  let span = toBlock - fromBlock;
  if (span < 1n) span = 1n;
  let cursor = fromBlock;
  while (cursor <= toBlock) {
    const end = cursor + span > toBlock ? toBlock : cursor + span;
    try {
      const logs = await fetchRange(cursor, end);
      await handle(logs, end);
      cursor = end + 1n;
    } catch (error) {
      const narrower = ethGetLogsLimit(error);
      if (narrower == null || narrower >= end - cursor) throw error;
      span = narrower;
    }
  }
}

export async function getLogsInRange<
  TArgs extends { fromBlock?: bigint; toBlock?: bigint },
  TLog,
>(
  fetchLogs: (args: TArgs) => Promise<TLog[]>,
  args: TArgs,
): Promise<TLog[]> {
  const fromBlock = args.fromBlock ?? 0n;
  const toBlock = args.toBlock ?? fromBlock;
  const logs: TLog[] = [];
  await forLogRange(
    (from, to) => fetchLogs({ ...args, fromBlock: from, toBlock: to }),
    fromBlock,
    toBlock,
    (chunk) => {
      logs.push(...chunk);
    },
  );
  return logs;
}

/**
 * Returns an HTTP(S) or WebSocket(S) viem transport for the given RPC URL.
 */
export function transportFromRpcUrl(rpcUrl: string): Transport {
  const trimmed = rpcUrl.trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("wss://") || lower.startsWith("ws://")) {
    return webSocket(trimmed);
  }
  return http(trimmed);
}
