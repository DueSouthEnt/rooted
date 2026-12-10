import { describe, expect, it } from "vitest";

/** One database round trip. 80ms is a fair figure for a hosted database, not a guess about Graeme's wifi. */
const RTT_MS = 80;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Each number is how many queries run together. The next number waits for that group. */
async function timeWaves(waves: number[], rtt = RTT_MS) {
  const started = performance.now();
  for (const count of waves) {
    await Promise.all(Array.from({ length: count }, () => delay(rtt)));
  }
  return performance.now() - started;
}

describe("flower page round trips", () => {
  it("loads What will grow in one wave instead of three", async () => {
    const before = await timeWaves([1, 1, 5]);
    const after = await timeWaves([6]);
    expect(before).toBeGreaterThan(RTT_MS * 2.5);
    expect(after).toBeLessThan(RTT_MS * 1.8);
    expect(after).toBeLessThan(before / 2);
  });

  it("loads the year plan in one wave instead of five", async () => {
    const before = await timeWaves([1, 1, 5, 1, 1]);
    const after = await timeWaves([8]);
    expect(before).toBeGreaterThan(RTT_MS * 4.5);
    expect(after).toBeLessThan(RTT_MS * 1.8);
  });
});
