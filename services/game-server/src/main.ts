import { readConfig } from './config.ts';
import { Hub } from './hub.ts';
import { internalServer } from './internal.ts';
import { Lobby } from './lobby.ts';
import { errorName, log } from './log.ts';
import { processStats, Samples } from './metrics.ts';
import { HttpPortal } from './portal.ts';
import { Sockets } from './sockets.ts';
import { RedisStore } from './store.ts';

const config = readConfig(process.env);
const store = new RedisStore(config.redisUrl, config.instanceId, log);
const hub = new Hub({ store, log, times: config });
const commits = new Samples();
const batches = new Samples();
const portal = new HttpPortal({
    url: config.portalUrl, secret: config.secret, parallel: config.commitParallel, log,
    onHealth: ok => hub.portalAnswered(ok),
    onCommit: (ms, size) => { commits.add(ms); batches.add(size); },
});
hub.use(portal);
const lobby = new Lobby({ hub, portal, store, log, times: config });
const sockets = new Sockets({ config, hub, lobby, portal, store, log });
const internal = internalServer({
    secret: config.secret, ready: () => hub.ready, openTables: () => lobby.openTables(),
    refresh: (rooms, changed) => { hub.refresh(rooms); if (changed) lobby.changed(true); },
    stats: () => ({
        present: hub.seats, agreed: hub.agreed,
        ready: hub.ready, redis: store.ok, portal: hub.portalOk, connections: sockets.connections, players: new Set([...hub.people(false), ...lobby.people()]).size, lobby_viewers: lobby.viewers, rooms: hub.size, playing: hub.playing,
        refused_connections: sockets.refused, ...processStats(), commit_ms: commits.summary(), commit_batch: batches.summary(), counters: Object.fromEntries(hub.counters),
    }),
});

let stopping = false;
async function stop(signal: string) {
    if (stopping) return;
    stopping = true;
    log('info', 'stopping', { signal });
    await lobby.stop();
    await sockets.stop();
    await hub.stop();
    internal.close();
    store.close();
    process.exit(0);
}
process.on('SIGTERM', () => void stop('SIGTERM'));
process.on('SIGINT', () => void stop('SIGINT'));
process.on('unhandledRejection', error => log('error', 'unhandled', { error: errorName(error) }));

store.connect();
internal.listen(config.internalPort);
// The public door opens only after the matches are back, so nobody finds an empty table.
await new Promise(resolve => { setTimeout(resolve, 500); });
await hub.start();
lobby.start();
sockets.server.listen(config.publicPort, () => log('info', 'listening', { public: config.publicPort, internal: config.internalPort }));
