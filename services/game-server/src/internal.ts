/* The internal door, never published: health for Docker, numbers and notices for Laravel. */
import { createServer, type Server } from 'node:http';
import { z } from 'zod';
import { isSigned } from './signature.ts';

const MAX_BODY = 64 * 1024;

export function internalServer(options: { secret: string; ready: () => boolean; stats: () => object; openTables: () => string[]; refresh: (rooms: string[], lobby: boolean) => void }): Server {
    return createServer((request, response) => {
        const answer = (status: number, data: object) => { response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(data)); };
        const { method = 'GET', url = '/' } = request;
        if (method === 'GET' && url === '/health/live') return answer(200, { ok: true });
        if (method === 'GET' && url === '/health/ready') return answer(options.ready() ? 200 : 503, { ready: options.ready() });

        let body = '';
        request.setEncoding('utf8');
        request.on('data', (chunk: string) => {
            body += chunk;
            if (body.length > MAX_BODY) request.destroy();
        });
        request.on('end', () => {
            if (!isSigned(options.secret, request.headers, method, url, body)) return answer(404, {});
            if (method === 'GET' && url === '/internal/stats') return answer(200, options.stats());
            if (method === 'GET' && url === '/internal/lobby') return answer(200, { tables: options.openTables() });
            if (method === 'POST' && url === '/internal/refresh') {
                let notice: { rooms: string[]; lobby: boolean };
                try { notice = z.object({ rooms: z.array(z.uuid()).max(500), lobby: z.boolean().default(false) }).parse(JSON.parse(body)); } catch { return answer(422, {}); }
                options.refresh(notice.rooms, notice.lobby);
                return answer(202, { ok: true });
            }
            answer(404, {});
        });
    });
}
