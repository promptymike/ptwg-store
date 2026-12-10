export type PlannerData = Record<string, string>;
export type PlannerSaveState = "loading" | "saved" | "saving" | "error" | "conflict";
export type PlannerDraft = { data: PlannerData; version: number };

export function isPlannerData(value: unknown): value is PlannerData {
  return Boolean(value && typeof value === "object" && !Array.isArray(value)
    && Object.values(value).every((entry) => typeof entry === "string"));
}

type Options = {
  url: string;
  fetch: typeof fetch;
  state: (state: PlannerSaveState) => void;
  readDraft: () => PlannerDraft | null;
  writeDraft: (draft: PlannerDraft | null) => void;
};

/** One request at a time. A draft survives navigation; conflicts never overwrite. */
export class PlannerSaveController {
  data: PlannerData = {};
  version = 0;
  ready = false;
  conflict = false;
  private revision = 0;
  private savedRevision = 0;
  private pending: Promise<void> | null = null;
  private loading: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private retryDelay = 1500;
  private disposed = false;

  constructor(private options: Options) {}

  get dirty() { return this.revision !== this.savedRevision; }

  private persist() {
    if (!this.ready) return;
    this.options.writeDraft(this.dirty ? { data: { ...this.data }, version: this.version } : null);
  }

  load(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    if (this.loading) return this.loading;
    this.loading = this.loadOnce().finally(() => { this.loading = null; });
    return this.loading;
  }

  private async loadOnce(): Promise<boolean> {
    this.options.state("loading");
    try {
      const response = await this.options.fetch(this.options.url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error("Load failed");
      const payload = await response.json();
      if (!isPlannerData(payload.data) || !Number.isSafeInteger(payload.version)) throw new Error("Invalid state");
      if (this.disposed) return false;
      this.data = { ...payload.data };
      this.version = payload.version;
      const draft = this.options.readDraft();
      if (draft && isPlannerData(draft.data) && Number.isSafeInteger(draft.version)) {
        const same = JSON.stringify(Object.entries(draft.data).sort()) === JSON.stringify(Object.entries(this.data).sort());
        if (!same) {
          this.data = { ...draft.data };
          this.revision++;
          this.conflict = draft.version !== this.version;
          if (this.conflict) this.version = draft.version;
        }
      }
      this.ready = true;
      this.persist();
      this.options.state(this.conflict ? "conflict" : this.dirty ? "saving" : "saved");
      if (this.dirty && !this.conflict) this.schedule();
      return true;
    } catch {
      if (!this.disposed) this.options.state("error");
      return false;
    }
  }

  change(key: string, value: string | null) {
    if (!this.ready || this.conflict || this.disposed) return;
    if (value === null) delete this.data[key];
    else Object.defineProperty(this.data, key, { value, writable: true, enumerable: true, configurable: true });
    this.revision++;
    this.persist();
    this.options.state("saving");
    this.schedule();
  }

  clear() {
    if (!this.ready || this.conflict || this.disposed) return;
    this.data = {};
    this.revision++;
    this.persist();
    this.options.state("saving");
    this.schedule();
  }

  private schedule(delay = 700) {
    if (this.timer) clearTimeout(this.timer);
    if (!this.disposed) this.timer = setTimeout(() => { void this.flush(); }, delay);
  }

  async flush(leaving = false): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.pending) return this.pending;
    if (!this.ready || !this.dirty || this.conflict) return;
    const revision = this.revision;
    const body = JSON.stringify({ data: this.data, expectedVersion: this.version });
    this.options.state("saving");
    this.pending = (async () => {
      try {
        const response = await this.options.fetch(this.options.url, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body,
          // Browsers cap keepalive requests at 64 KiB. Larger drafts remain recoverable.
          keepalive: leaving && new TextEncoder().encode(body).length < 60_000,
          signal: AbortSignal.timeout(20_000),
        });
        if (response.status === 409 || response.status === 428) {
          this.conflict = true;
          this.options.state("conflict");
          return;
        }
        if (!response.ok) throw new Error("Save failed");
        const payload = await response.json();
        if (!Number.isSafeInteger(payload.version)) throw new Error("Invalid save response");
        this.version = payload.version;
        this.savedRevision = revision;
        this.retryDelay = 1500;
        this.persist();
        this.options.state(this.dirty ? "saving" : "saved");
      } catch {
        this.options.state("error");
        this.schedule(this.retryDelay);
        this.retryDelay = Math.min(this.retryDelay * 2, 30_000);
      } finally {
        this.pending = null;
      }
    })();
    await this.pending;
    if (this.dirty && !this.conflict && !this.timer && !this.disposed) this.schedule(0);
  }

  discardDraft() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.savedRevision = this.revision;
    this.conflict = false;
    this.options.writeDraft(null);
  }

  dispose() {
    this.disposed = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.persist();
    void this.flush(true);
  }
}
