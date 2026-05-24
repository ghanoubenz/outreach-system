/**
 * Simple rate limiter for Graph API calls.
 * Tracks calls per hour and enforces delay between sends.
 */

export class RateLimiter {
  private callsThisHour = 0;
  private hourStart = Date.now();
  private lastCallTime = 0;

  constructor(
    private readonly maxPerHour: number,
    private readonly minDelayMs: number,
    private readonly maxDelayMs: number
  ) {}

  /** Wait for a randomized delay between min and max. */
  async waitForDelay(): Promise<void> {
    const elapsed = Date.now() - this.lastCallTime;
    const delay = this.randomDelay();
    if (elapsed < delay) {
      await sleep(delay - elapsed);
    }
    this.lastCallTime = Date.now();
  }

  /** Check if we're within hourly limit. Reset counter if hour rolled. */
  canProceed(): boolean {
    const now = Date.now();
    if (now - this.hourStart > 60 * 60 * 1000) {
      this.callsThisHour = 0;
      this.hourStart = now;
    }
    return this.callsThisHour < this.maxPerHour;
  }

  recordCall(): void {
    this.callsThisHour++;
    this.lastCallTime = Date.now();
  }

  getRemainingThisHour(): number {
    return Math.max(0, this.maxPerHour - this.callsThisHour);
  }

  private randomDelay(): number {
    return this.minDelayMs + Math.random() * (this.maxDelayMs - this.minDelayMs);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export { sleep };
