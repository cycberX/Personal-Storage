/**
 * Structured logger with credential masking and log level management.
 */

const LOG_LEVELS = {
    DEBUG: 10,
    INFO: 20,
    WARN: 30,
    ERROR: 40,
    NONE: 100
};

/**
 * Masks credentials in connection strings and URLs.
 * Example: mongodb://admin:secret123@localhost:27017/db -> mongodb://admin:***@localhost:27017/db
 */
export function maskUri(uri) {
    if (typeof uri !== "string") return uri;
    return uri.replace(
        /(mongodb(?:\+srv)?:\/\/)([^:@\s]+):([^@\s]+)@/gi,
        "$1$2:***@"
    );
}

/**
 * Sanitizes an object or string recursively to prevent leaking credentials.
 */
export function sanitizeMeta(obj) {
    if (!obj || typeof obj !== "object") {
        if (typeof obj === "string") return maskUri(obj);
        return obj;
    }

    if (obj instanceof Error) {
        return {
            name: obj.name,
            message: maskUri(obj.message),
            stack: obj.stack ? maskUri(obj.stack) : undefined,
            code: obj.code,
            details: sanitizeMeta(obj.details)
        };
    }

    if (Array.isArray(obj)) {
        return obj.map(item => sanitizeMeta(item));
    }

    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
        if (/(password|secret|token|cred|auth)/i.test(key)) {
            sanitized[key] = "***";
        } else if (typeof value === "string") {
            sanitized[key] = maskUri(value);
        } else if (typeof value === "object" && value !== null) {
            sanitized[key] = sanitizeMeta(value);
        } else {
            sanitized[key] = value;
        }
    }
    return sanitized;
}

export class Logger {
    constructor({ level = "INFO", customHandler = null, prefix = "MongoShard" } = {}) {
        this.level = LOG_LEVELS[String(level).toUpperCase()] || LOG_LEVELS.INFO;
        this.customHandler = customHandler;
        this.prefix = prefix;
    }

    _log(levelName, message, meta = {}) {
        const numericLevel = LOG_LEVELS[levelName];
        if (numericLevel < this.level) return;

        const timestamp = new Date().toISOString();
        const safeMessage = maskUri(message);
        const safeMeta = sanitizeMeta(meta);

        if (this.customHandler) {
            this.customHandler({
                timestamp,
                level: levelName,
                prefix: this.prefix,
                message: safeMessage,
                meta: safeMeta
            });
            return;
        }

        const metaStr = Object.keys(safeMeta).length > 0 ? " " + JSON.stringify(safeMeta) : "";
        const line = `[${timestamp}] [${this.prefix}] [${levelName}] ${safeMessage}${metaStr}`;

        if (levelName === "ERROR") {
            console.error(line);
        } else if (levelName === "WARN") {
            console.warn(line);
        } else {
            console.log(line);
        }
    }

    debug(message, meta) {
        this._log("DEBUG", message, meta);
    }

    info(message, meta) {
        this._log("INFO", message, meta);
    }

    warn(message, meta) {
        this._log("WARN", message, meta);
    }

    error(message, meta) {
        this._log("ERROR", message, meta);
    }
}

export const defaultLogger = new Logger({
    level: process.env.LOG_LEVEL || "INFO"
});
