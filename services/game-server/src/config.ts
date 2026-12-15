/* Settings from the environment, checked once at start. Times are in milliseconds inside the service. */
import { hostname } from 'node:os';
import { z } from 'zod';

const seconds = (value: number) => z.coerce.number().positive().default(value).transform(item => Math.round(item * 1000));
const count = (value: number) => z.coerce.number().int().positive().default(value);

const schema = z.object({
    GAMES_INTERNAL_SECRET: z.string().min(32, 'use at least 32 characters'),
    /** Laravel, on the internal network. */
    PORTAL_INTERNAL_URL: z.url(),
    REDIS_URL: z.url(),
    /** Pages that may open connections, separated by commas. */
    ALLOWED_ORIGINS: z.string().min(1),
    PUBLIC_PORT: count(8090),
    PUBLIC_PATH: z.string().startsWith('/').default('/mesa'),
    INTERNAL_PORT: count(8091),
    INSTANCE_ID: z.string().min(1).default(hostname()),
    /** Number of reverse proxies in front of the service: how many X-Forwarded-For entries to trust. */
    TRUSTED_PROXIES: z.coerce.number().int().min(0).default(0),

    ACTION_SECONDS: seconds(60),
    /** Pause to read the result of a hand before the next one is dealt. */
    BETWEEN_HANDS_SECONDS: seconds(20),
    RECONNECT_SECONDS: seconds(120),
    /** At a public table with both seats taken: time for both to get ready. */
    READY_SECONDS: seconds(90),
    /** Time nobody gets less than after a failure of the service. */
    RECOVERY_SECONDS: seconds(15),
    MAX_CONSECUTIVE_TIMEOUTS: count(2),
    MAX_TIMEOUTS: count(3),

    MAX_CONNECTIONS_PER_IP: count(40),
    MAX_NEW_CONNECTIONS_PER_MINUTE: count(60),
    COMMIT_PARALLEL: count(3),
});

export type Config = {
    secret: string; portalUrl: string; redisUrl: string; origins: ReadonlySet<string>;
    publicPort: number; publicPath: string; internalPort: number; instanceId: string; trustedProxies: number;
    actionMs: number; betweenMs: number; reconnectMs: number; readyMs: number; recoveryMs: number; maxConsecutiveTimeouts: number; maxTimeouts: number;
    maxConnectionsPerIp: number; maxNewConnectionsPerMinute: number; commitParallel: number;
};

export function readConfig(env: NodeJS.ProcessEnv): Config {
    const result = schema.safeParse(env);
    // Only names and reasons: a bad secret must not end up in the log.
    if (!result.success) throw new Error(`Configuração inválida: ${result.error.issues.map(issue => `${issue.path.join('.')} (${issue.message})`).join('; ')}`);
    const value = result.data;
    return {
        secret: value.GAMES_INTERNAL_SECRET, portalUrl: value.PORTAL_INTERNAL_URL.replace(/\/+$/, ''), redisUrl: value.REDIS_URL,
        origins: new Set(value.ALLOWED_ORIGINS.split(',').map(origin => origin.trim().replace(/\/+$/, '')).filter(Boolean)),
        publicPort: value.PUBLIC_PORT, publicPath: value.PUBLIC_PATH, internalPort: value.INTERNAL_PORT,
        instanceId: value.INSTANCE_ID, trustedProxies: value.TRUSTED_PROXIES,
        actionMs: value.ACTION_SECONDS, betweenMs: value.BETWEEN_HANDS_SECONDS, reconnectMs: value.RECONNECT_SECONDS, readyMs: value.READY_SECONDS, recoveryMs: value.RECOVERY_SECONDS,
        maxConsecutiveTimeouts: value.MAX_CONSECUTIVE_TIMEOUTS, maxTimeouts: value.MAX_TIMEOUTS,
        maxConnectionsPerIp: value.MAX_CONNECTIONS_PER_IP, maxNewConnectionsPerMinute: value.MAX_NEW_CONNECTIONS_PER_MINUTE, commitParallel: value.COMMIT_PARALLEL,
    };
}
