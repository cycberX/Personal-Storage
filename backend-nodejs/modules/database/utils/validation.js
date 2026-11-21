import { ObjectId, Binary, Long, Decimal128, Int32 } from "mongodb";
import { MissingIdError, InvalidIdError, DuplicateIdError } from "./errors.js";

/**
 * Validates that an _id value is present and belongs to a supported MongoDB type.
 * Supported types:
 * - string (non-empty)
 * - number (finite integer or float)
 * - ObjectId (valid 24-hex string or ObjectId instance)
 * - Binary / UUID
 * - Long / Int32 / Decimal128
 * - Date
 */
export function validateId(id) {
    if (id === undefined || id === null) {
        throw new MissingIdError("Document is missing the mandatory '_id' field");
    }

    // String
    if (typeof id === "string") {
        if (id.length === 0) {
            throw new InvalidIdError("String '_id' cannot be empty");
        }
        return id;
    }

    // Number
    if (typeof id === "number") {
        if (!Number.isFinite(id)) {
            throw new InvalidIdError("Number '_id' must be finite (not NaN or Infinity)");
        }
        return id;
    }

    // BigInt
    if (typeof id === "bigint") {
        return id;
    }

    // Date
    if (id instanceof Date) {
        if (Number.isNaN(id.getTime())) {
            throw new InvalidIdError("Date '_id' must be a valid date");
        }
        return id;
    }

    // ObjectId
    if (id instanceof ObjectId || (id && id._bsontype === "ObjectId")) {
        return id;
    }

    // Binary / UUID
    if (id instanceof Binary || (id && id._bsontype === "Binary") || Buffer.isBuffer(id)) {
        return id;
    }

    // BSON Numeric Types
    if (
        id instanceof Long || (id && id._bsontype === "Long") ||
        id instanceof Decimal128 || (id && id._bsontype === "Decimal128") ||
        id instanceof Int32 || (id && id._bsontype === "Int32")
    ) {
        return id;
    }

    // Objects with custom toString or standard BSON types
    if (typeof id === "object") {
        if (id._bsontype) {
            return id;
        }
        // Custom object types are supported if serializable
        return id;
    }

    throw new InvalidIdError(`Unsupported '_id' type: ${typeof id}`);
}

/**
 * Validates a single document for insertion or replacement.
 * Enforces developer-provided _id.
 */
export function validateDocument(doc) {
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
        throw new InvalidIdError("Document must be a valid non-null object");
    }

    if (!Object.prototype.hasOwnProperty.call(doc, "_id") || doc._id === undefined || doc._id === null) {
        throw new MissingIdError("Every document must provide a developer-controlled '_id' before insertion");
    }

    validateId(doc._id);
    return doc;
}

/**
 * Validates an array of documents for insertMany.
 * Checks for intra-batch duplicate _id values and missing _id fields.
 */
export function validateDocuments(docs) {
    if (!Array.isArray(docs)) {
        throw new InvalidIdError("Documents must be provided as an array");
    }

    if (docs.length === 0) {
        return [];
    }

    const seenIds = new Set();

    for (let i = 0; i < docs.length; i++) {
        const doc = docs[i];
        if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
            throw new InvalidIdError(`Document at index ${i} is not a valid object`);
        }

        if (!Object.prototype.hasOwnProperty.call(doc, "_id") || doc._id === undefined || doc._id === null) {
            throw new MissingIdError(`Document at index ${i} is missing required '_id'`);
        }

        validateId(doc._id);

        const idString = typeof doc._id === "object" && doc._id !== null
            ? (doc._id.toHexString ? doc._id.toHexString() : JSON.stringify(doc._id))
            : String(doc._id);

        if (seenIds.has(idString)) {
            throw new DuplicateIdError(doc._id, "batch", new Error(`Duplicate _id '${idString}' found within the same batch at index ${i}`));
        }
        seenIds.add(idString);
    }

    return docs;
}
