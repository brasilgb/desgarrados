/*
 * One JSON line per event. Callers pass identifiers and numbers only: never messages of players, tickets,
 * sessions, seeds, actions or records.
 */
type Fields = Record<string, string | number | boolean | null | undefined>;
export type Log = (level: 'info' | 'warn' | 'error', event: string, fields?: Fields) => void;

export const log: Log = (level, event, fields = {}) => {
    process.stdout.write(`${JSON.stringify({ time: new Date().toISOString(), level, event, ...fields })}\n`);
};

/** Kind of an error without its text, which could carry data. */
export const errorName = (error: unknown): string => {
    if (!(error instanceof Error)) return 'unknown';
    const cause = (error.cause as { code?: unknown } | undefined)?.code;
    return typeof cause === 'string' ? `${error.name}:${cause}` : error.name;
};
