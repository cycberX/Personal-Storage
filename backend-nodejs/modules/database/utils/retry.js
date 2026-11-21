import { CircuitBreakerError } from "./errors.js";

/**
 * Checks if an error is considered transient and safe to retry.
 */
export function isRetryableError(error) {
    if (!error) return false;

    // Duplicate key error is NOT automatically retried as transient
    if (error.code === 11000 || error.code === 11001 || /E11000/i.test(error.message)) {
        return false;
    }

    // Network / Socket errors
    if (
        error.name === "MongoNetworkError" ||
        error.name === "MongoServerSelectionError" ||
        error.name === "MongoTopologyClosedError" ||
        error.name === "MongoPoolClearedError" ||
        error.name === "MongoWaitQueueTimeoutError" ||
        /connection.*timed\s*out/i.test(error.message) ||
        /socket\s*closed/i.test(error.message) ||
        /ECONNRESET/i.test(error.message) ||
        /ECONNREFUSED/i.test(error.message) ||
        /ETIMEDOUT/i.test(error.message) ||
        /topology was destroyed/i.test(error.message)
    ) {
        return true;
    }

    return false;
}

/**
 * Executes an async function with bounded exponential backoff and jitter.
 */
export async function retryWithBackoff(fn, options = {}) {
    const {
        maxRetries = 3,
        initialDelayMs = 100,
        maxDelayMs = 2000,
        backoffFactor = 2,
        jitter = true,
        shouldRetry = isRetryableError,
        onRetry = null
    } = options;

    let attempt = 0;
    let delay = initialDelayMs;

    while (true) {
        try {
            return await fn(attempt);
        } catch (error) {
            attempt++;
            if (attempt > maxRetries || !shouldRetry(error)) {
                throw error;
            }

            // Calculate backoff with jitter
            let sleepMs = Math.min(delay, maxDelayMs);
            if (jitter) {
                // Full jitter: uniformly random between 0 and sleepMs
                sleepMs = Math.floor(Math.random() * sleepMs);
            }

            if (typeof onRetry === "function") {
                onRetry({ error, attempt, nextDelayMs: sleepMs });
            }

            await new Promise(resolve => setTimeout(resolve, sleepMs));
            delay *= backoffFactor;
        }
    }
}

/**
 * Circuit Breaker implementation for isolated shard fault tolerance.
 */
export class CircuitBreaker {
    constructor({
        shardId,
        failureThreshold = 5,
        successThreshold = 2,
        resetTimeoutMs = 10000
    } = {}) {
        this.shardId = shardId;
        this.failureThreshold = failureThreshold;
        this.successThreshold = successThreshold;
        this.resetTimeoutMs = resetTimeoutMs;

        this.state = "CLOSED"; // CLOSED | OPEN | HALF_OPEN
        this.failureCount = 0;
        this.successCount = 0;
        this.nextAttempt = Date.now();
    }

    canExecute() {
        if (this.state === "CLOSED") {
            return true;
        }

        if (this.state === "OPEN") {
            if (Date.now() >= this.nextAttempt) {
                this.state = "HALF_OPEN";
                this.successCount = 0;
                return true;
            }
            return false;
        }

        if (this.state === "HALF_OPEN") {
            return true;
        }

        return false;
    }

    recordSuccess() {
        if (this.state === "HALF_OPEN") {
            this.successCount++;
            if (this.successCount >= this.successThreshold) {
                this.state = "CLOSED";
                this.failureCount = 0;
                this.successCount = 0;
            }
        } else if (this.state === "CLOSED") {
            this.failureCount = 0;
        }
    }

    recordFailure() {
        this.failureCount++;
        if (this.state === "HALF_OPEN" || this.failureCount >= this.failureThreshold) {
            this.state = "OPEN";
            this.nextAttempt = Date.now() + this.resetTimeoutMs;
        }
    }

    async execute(fn) {
        if (!this.canExecute()) {
            throw new CircuitBreakerError(this.shardId);
        }

        try {
            const result = await fn();
            this.recordSuccess();
            return result;
        } catch (error) {
            this.recordFailure();
            throw error;
        }
    }
}
