/* Numbers for the admin panel and for the load tests. */
import { monitorEventLoopDelay } from 'node:perf_hooks';

const KEEP = 5000;

export class Samples {
    private values: number[] = [];
    private next = 0;
    total = 0;

    add(value: number) {
        this.values[this.next] = value;
        this.next = (this.next + 1) % KEEP;
        this.total += 1;
    }

    summary() {
        const sorted = [...this.values].sort((a, b) => a - b);
        const at = (share: number) => Math.round((sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0) * 10) / 10;
        return { total: this.total, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: Math.round((sorted.at(-1) ?? 0) * 10) / 10 };
    }
}

const loop = monitorEventLoopDelay({ resolution: 10 });
loop.enable();

export function processStats() {
    const { user, system } = process.cpuUsage();
    return {
        uptime_seconds: Math.round(process.uptime()),
        memory_mb: Math.round(process.memoryUsage().rss / 1048576),
        cpu_seconds: Math.round((user + system) / 1e4) / 100,
        event_loop_p99_ms: Math.round(loop.percentile(99) / 1e5) / 10,
    };
}
