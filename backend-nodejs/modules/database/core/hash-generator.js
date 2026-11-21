import crypto from "crypto";
import { BSON, Long } from "mongodb";
import { validateId } from "../utils/validation.js";

/**
 * Stable, deterministic hash generator that maps developer-controlled _id
 * values to virtual buckets using canonical BSON serialization + SHA-256.
 */
export class HashGenerator {
    constructor({ totalBuckets = 1024, algorithm = "sha256" } = {}) {
        this.totalBuckets = totalBuckets;
        this.algorithm = algorithm;
    }

    /**
     * Canonicalizes an _id into BSON binary bytes.
     */
    canonicalizeId(id) {
        validateId(id);

        let valueToSerialize = id;
        if (typeof id === "bigint") {
            try {
                valueToSerialize = Long.fromString(id.toString());
            } catch {
                valueToSerialize = id.toString();
            }
        }

        try {
            return BSON.serialize({ _id: valueToSerialize });
        } catch (error) {
            // Fallback canonicalization if custom object fails direct BSON serialization
            const fallbackStr = typeof id === "object" && id !== null
                ? (id.toHexString ? id.toHexString() : JSON.stringify(id))
                : String(id);
            return BSON.serialize({ _id: fallbackStr });
        }
    }

    /**
     * Computes a deterministic cryptographic/stable hash buffer for the given _id.
     */
    computeHash(id) {
        const canonicalBytes = this.canonicalizeId(id);
        return crypto.createHash(this.algorithm).update(canonicalBytes).digest();
    }

    /**
     * Maps an _id to a virtual bucket in [0, totalBuckets - 1].
     */
    getBucketId(id) {
        const digest = this.computeHash(id);
        // Read the first 8 bytes as a 64-bit unsigned big-endian integer
        const highValue = digest.readBigUInt64BE(0);
        return Number(highValue % BigInt(this.totalBuckets));
    }
}
