export interface DbClient {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
  transaction<T>(work: (client: DbClient) => Promise<T>): Promise<T>;
}
