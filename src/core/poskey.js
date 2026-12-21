/**
 * Short, stable position ids shared by the opening names file and the explorer data.
 * posHash(key) takes Chess#key() (FEN without move counters) and returns 12 hex characters (48 bits):
 * two 32-bit FNV-style hashes, so a collision among a million positions is about 1 in 500.
 * Node scripts and the browser use this same function, so ids always match.
 */
export function posHash(key) {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15;
  }
  return (a >>> 0).toString(16).padStart(8, '0') + ((b >>> 0) & 0xffff).toString(16).padStart(4, '0');
}

/** Explorer shard file for a position id: 512 files named 000 to 1ff. */
export const SHARDS = 512;
export const shardOf = hash => (parseInt(hash.slice(0, 4), 16) % SHARDS).toString(16).padStart(3, '0');
