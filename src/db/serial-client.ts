import { Client } from "pg";

/**
 * A pg client that sends one query at a time. A request's queries share one
 * connection (the Partner's transaction), and pages start several at once
 * with `Promise.all`. A connection runs them one by one anyway; pg 8 queues
 * them itself but warns, and pg 9 will refuse. Here each query waits for the
 * one before it instead.
 */
export class SerialClient extends Client {
  #previous: Promise<unknown> = Promise.resolve();

  // pg's overloads can't be restated one by one; the arguments pass through.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override query(...args: any[]): any {
    const last = args.at(-1);
    // Callback and Submittable (cursor, stream) forms are left to pg.
    if (typeof last === "function" || typeof args[0]?.submit === "function") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (super.query as any)(...args);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const run = this.#previous.then(() => (super.query as any)(...args));
    this.#previous = run.catch(() => {});
    return run;
  }
}
