export interface DbClient {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
  jsonb(value: unknown): unknown;
  transaction<T>(work: (client: DbClient) => Promise<T>): Promise<T>;
}
