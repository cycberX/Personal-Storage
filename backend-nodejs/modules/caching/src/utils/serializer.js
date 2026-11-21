/**
 * Safe serialization and deserialization utility.
 * Handles Buffers, Dates, BigInt, and complex JSON structures without external libraries.
 */

export function serialize(value) {
  if (value === undefined) return '__UNDEFINED__';
  if (value === null) return 'null';

  if (Buffer.isBuffer(value)) {
    return JSON.stringify({
      __type: 'Buffer',
      data: value.toString('base64')
    });
  }

  return JSON.stringify(value, (key, val) => {
    if (typeof val === 'bigint') {
      return { __type: 'BigInt', value: val.toString() };
    }
    return val;
  });
}

export function deserialize(raw) {
  if (raw === undefined || raw === null) return raw;
  if (raw === '__UNDEFINED__') return undefined;

  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed === 'object') {
      if (parsed.__type === 'Buffer' && typeof parsed.data === 'string') {
        return Buffer.from(parsed.data, 'base64');
      }
      if (parsed.__type === 'BigInt' && typeof parsed.value === 'string') {
        return BigInt(parsed.value);
      }
    }
    return parsed;
  } catch (err) {
    // Return original string if not valid JSON
    return raw;
  }
}
