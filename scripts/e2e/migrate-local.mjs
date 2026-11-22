// Run the real migration runner against the local E2E database (local Postgres has no TLS).
import pg from "pg";
const Pool = pg.Pool;
pg.Pool = class extends Pool {
  constructor(options) {
    super({ ...options, ssl: false });
  }
};
await import("../migrate-community.mjs");
