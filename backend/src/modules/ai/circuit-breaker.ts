export type CircuitState = "closed" | "open" | "half_open";

export type CircuitOptions = { failureThreshold: number; windowMs: number; cooldownMs: number };

export const DEFAULT_CIRCUIT: CircuitOptions = { failureThreshold: 3, windowMs: 60_000, cooldownMs: 60_000 };

/**
 * One per model. Open = skip the model without waiting on a sure failure; after the cooldown one
 * probe request is allowed (half-open): success closes the circuit, failure opens it again.
 */
export class CircuitBreaker {
  private failures: number[] = [];
  private openUntil = 0;
  private current: CircuitState = "closed";

  constructor(
    private readonly options: CircuitOptions = DEFAULT_CIRCUIT,
    private readonly now: () => number = Date.now,
  ) {}

  canTry(): boolean {
    if (this.current === "open" && this.now() >= this.openUntil) this.current = "half_open";
    return this.current !== "open";
  }

  recordSuccess(): void {
    this.failures = [];
    this.current = "closed";
  }

  recordFailure(): void {
    const now = this.now();
    if (this.current === "half_open") {
      this.trip(this.options.cooldownMs);
      return;
    }
    this.failures = [...this.failures.filter((at) => now - at < this.options.windowMs), now];
    if (this.failures.length >= this.options.failureThreshold) this.trip(this.options.cooldownMs);
  }

  /** Opens for a known time, e.g. a quota reset or a provider's Retry-After. */
  trip(ms: number): void {
    this.current = "open";
    this.openUntil = this.now() + ms;
    this.failures = [];
  }

  state(): CircuitState {
    this.canTry();
    return this.current;
  }
}
