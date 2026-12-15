/**
 * The seam that keeps a future B/S mode cheap (ADR-0002): the domain talks to this interface,
 * never to `tauri-plugin-sql` directly. A server-backed adapter implements the same shape.
 */
export type StorageAdapter = {
  all<T>(sql: string, params?: readonly unknown[]): Promise<T[]>;
  get<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
  run(sql: string, params?: readonly unknown[]): Promise<void>;
  transaction<T>(fn: (tx: StorageAdapter) => Promise<T>): Promise<T>;
};
