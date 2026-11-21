import { EventEmitter } from "events";
import { defaultLogger } from "../utils/logger.js";

/**
 * Periodically monitors shard database availability, ping latency,
 * and tracks circuit breaker health status.
 */
export class HealthMonitor extends EventEmitter {
    constructor({ connectionManager, shardRegistry, intervalMs = 15000, logger = defaultLogger } = {}) {
        super();
        this.connectionManager = connectionManager;
        this.shardRegistry = shardRegistry;
        this.intervalMs = intervalMs;
        this.logger = logger;
        this.timer = null;
        this.isRunning = false;
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.timer = setInterval(() => {
            this.checkAll().catch(err => {
                this.logger.error("Health check cycle encountered an error", { error: err.message });
            });
        }, this.intervalMs);
        // Ensure the timer doesn't keep the Node.js process alive if everything else is done
        if (this.timer.unref) {
            this.timer.unref();
        }
        this.logger.debug("Health monitor started", { intervalMs: this.intervalMs });
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.isRunning = false;
        this.logger.debug("Health monitor stopped");
    }

    /**
     * Executes health checks against all registered shards.
     */
    async checkAll() {
        const pingResults = await this.connectionManager.pingAll();

        for (const [shardId, result] of Object.entries(pingResults)) {
            const shard = this.shardRegistry.getShard(shardId);
            const wasAlive = shard ? shard.health.isAlive : true;

            this.shardRegistry.updateHealth(shardId, {
                isAlive: result.isAlive,
                latencyMs: result.latencyMs,
                errorCount: result.isAlive ? 0 : ((shard ? shard.health.errorCount : 0) + 1)
            });

            if (wasAlive && !result.isAlive) {
                this.logger.warn(`Shard '${shardId}' went offline!`, { error: result.error });
                this.emit("shard:offline", { shardId, error: result.error });
            } else if (!wasAlive && result.isAlive) {
                this.logger.info(`Shard '${shardId}' recovered and is now online`, { latencyMs: result.latencyMs });
                this.emit("shard:online", { shardId, latencyMs: result.latencyMs });
            }
        }

        return pingResults;
    }
}
