import { describe, expect, test } from "bun:test";
import { CircuitBreaker } from "./circuit-breaker";

function clock(start = 0) {
  let now = start;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

describe("circuit breaker", () => {
  test("opens after 3 failures within 60 s, then allows a probe after the cooldown", () => {
    const time = clock();
    const breaker = new CircuitBreaker({ failureThreshold: 3, windowMs: 60_000, cooldownMs: 30_000 }, time.now);
    breaker.recordFailure();
    breaker.recordFailure();
    expect(breaker.canTry()).toBe(true);
    breaker.recordFailure();
    expect(breaker.state()).toBe("open");
    expect(breaker.canTry()).toBe(false);
    time.advance(30_000);
    expect(breaker.canTry()).toBe(true);
    expect(breaker.state()).toBe("half_open");
  });

  test("failures outside the window do not add up", () => {
    const time = clock();
    const breaker = new CircuitBreaker({ failureThreshold: 3, windowMs: 60_000, cooldownMs: 30_000 }, time.now);
    breaker.recordFailure();
    breaker.recordFailure();
    time.advance(61_000);
    breaker.recordFailure();
    expect(breaker.state()).toBe("closed");
  });

  test("trip opens for the given time; a failed probe re-opens, a success closes", () => {
    const time = clock();
    const breaker = new CircuitBreaker({ failureThreshold: 3, windowMs: 60_000, cooldownMs: 30_000 }, time.now);
    breaker.trip(300_000);
    expect(breaker.canTry()).toBe(false);
    time.advance(300_000);
    expect(breaker.canTry()).toBe(true);
    breaker.recordFailure();
    expect(breaker.state()).toBe("open");
    time.advance(30_000);
    expect(breaker.canTry()).toBe(true);
    breaker.recordSuccess();
    expect(breaker.state()).toBe("closed");
  });
});
