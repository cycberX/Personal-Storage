import { ObjectId, Binary, Long, Decimal128 } from "mongodb";

/**
 * Returns numeric priority corresponding to MongoDB's BSON type ordering.
 */
function getBsonTypeRank(val) {
    if (val === undefined || val === null) return 2; // Null / Undefined
    if (typeof val === "number" || typeof val === "bigint" || val instanceof Long || val instanceof Decimal128) return 3; // Numbers
    if (typeof val === "string") return 4; // String / Symbol
    if (val instanceof ObjectId || (val && val._bsontype === "ObjectId")) return 8; // ObjectId
    if (typeof val === "boolean") return 9; // Boolean
    if (val instanceof Date) return 10; // Date
    if (val instanceof Binary || Buffer.isBuffer(val)) return 7; // BinData
    if (Array.isArray(val)) return 6; // Array
    if (typeof val === "object") return 5; // Document
    return 14;
}

/**
 * Extracts a nested property value using dot-notation ("address.city").
 */
export function getFieldValue(doc, path) {
    if (!doc || typeof doc !== "object") return undefined;
    if (!path.includes(".")) return doc[path];

    const parts = path.split(".");
    let current = doc;
    for (const part of parts) {
        if (current === undefined || current === null) return undefined;
        current = current[part];
    }
    return current;
}

/**
 * Compares two values following BSON comparison semantics.
 */
export function compareBsonValues(a, b) {
    if (a === b) return 0;

    const rankA = getBsonTypeRank(a);
    const rankB = getBsonTypeRank(b);

    if (rankA !== rankB) {
        return rankA < rankB ? -1 : 1;
    }

    // Both same rank
    switch (rankA) {
        case 2: // Null / undefined
            return 0;

        case 3: { // Numbers
            const numA = typeof a === "bigint" || a instanceof Long ? Number(a) : (a instanceof Decimal128 ? parseFloat(a.toString()) : Number(a));
            const numB = typeof b === "bigint" || b instanceof Long ? Number(b) : (b instanceof Decimal128 ? parseFloat(b.toString()) : Number(b));
            if (numA < numB) return -1;
            if (numA > numB) return 1;
            return 0;
        }

        case 4: { // Strings
            return String(a).localeCompare(String(b));
        }

        case 8: { // ObjectId
            const hexA = a.toHexString ? a.toHexString() : String(a);
            const hexB = b.toHexString ? b.toHexString() : String(b);
            return hexA.localeCompare(hexB);
        }

        case 9: { // Boolean
            return a === b ? 0 : (a ? 1 : -1);
        }

        case 10: { // Date
            const timeA = a.getTime();
            const timeB = b.getTime();
            return timeA < timeB ? -1 : (timeA > timeB ? 1 : 0);
        }

        default: {
            const strA = JSON.stringify(a);
            const strB = JSON.stringify(b);
            return strA.localeCompare(strB);
        }
    }
}

/**
 * Creates a comparator function for documents based on a MongoDB sort specification.
 * Example sortSpec: { createdAt: -1, name: 1 }
 */
export function createDocumentComparator(sortSpec = {}) {
    const sortEntries = Object.entries(sortSpec);
    if (sortEntries.length === 0) {
        // Default deterministic tiebreaker: sort by _id ascending
        return (docA, docB) => compareBsonValues(docA._id, docB._id);
    }

    return (docA, docB) => {
        for (const [field, direction] of sortEntries) {
            const valA = getFieldValue(docA, field);
            const valB = getFieldValue(docB, field);
            const cmp = compareBsonValues(valA, valB);

            if (cmp !== 0) {
                const dir = (direction === -1 || direction === "desc") ? -1 : 1;
                return cmp * dir;
            }
        }

        // Deterministic tiebreaker on _id
        return compareBsonValues(docA._id, docB._id);
    };
}
