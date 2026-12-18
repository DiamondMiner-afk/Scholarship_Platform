export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function readParams(sp: SearchParams, keys: string[]): Promise<Record<string, string | undefined>> {
  const p = await sp;
  return Object.fromEntries(keys.map((k) => [k, typeof p[k] === "string" && p[k] !== "" ? (p[k] as string) : undefined]));
}
