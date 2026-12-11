/**
 * Recursive, order-aware diff for normalized Datamine JSON.
 *
 * Arrays of objects are matched by stable identity keys where possible,
 * otherwise by LCS of content hashes. Pure reorders are recorded separately
 * and flagged as noise; they are never silently sorted into equality.
 */
import { stableHash } from './blkx.mjs';

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function valueType(value) {
  return value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
}

function equal(a, b) {
  if (Object.is(a, b)) return true;
  if (valueType(a) !== valueType(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    return a.every((item, index) => equal(item, b[index]));
  }
  if (isPlainObject(a)) {
    const ak = Object.keys(a);
    const bk = Object.keys(b);
    if (ak.length !== bk.length) return false;
    return ak.every((key) => Object.prototype.hasOwnProperty.call(b, key) && equal(a[key], b[key]));
  }
  return false;
}

function escapePointer(part) {
  return String(part).replaceAll('~', '~0').replaceAll('/', '~1');
}

const ID_KEYS = ['name', 'index', 'blk', 'node', 'id', 'type', 'trigger', 'slot'];

function identityKey(oldArray, newArray) {
  for (const key of ID_KEYS) {
    const oldValues = oldArray.map((item) => (isPlainObject(item) ? item[key] : undefined));
    const newValues = newArray.map((item) => (isPlainObject(item) ? item[key] : undefined));
    if (oldValues.some((value) => value === undefined) || newValues.some((value) => value === undefined)) continue;
    const oldSet = new Set(oldValues.map(String));
    const newSet = new Set(newValues.map(String));
    if (oldSet.size !== oldValues.length || newSet.size !== newValues.length) continue;
    return key;
  }
  return null;
}

function sameMultiset(oldArray, newArray) {
  if (oldArray.length !== newArray.length) return false;
  const counts = new Map();
  for (const item of oldArray) counts.set(stableHash(item), (counts.get(stableHash(item)) ?? 0) + 1);
  for (const item of newArray) {
    const hash = stableHash(item);
    const count = counts.get(hash) ?? 0;
    if (!count) return false;
    counts.set(hash, count - 1);
  }
  return [...counts.values()].every((count) => count === 0);
}

function lcsMatches(oldArray, newArray) {
  const oldHashes = oldArray.map(stableHash);
  const newHashes = newArray.map(stableHash);
  if (oldHashes.length * newHashes.length > 40000) return null;
  const rows = oldHashes.length + 1;
  const cols = newHashes.length + 1;
  const dp = Array.from({ length: rows }, () => new Uint16Array(cols));
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      dp[i][j] = oldHashes[i - 1] === newHashes[j - 1]
        ? dp[i - 1][j - 1] + 1
        : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  const pairs = [];
  let i = rows - 1;
  let j = cols - 1;
  while (i > 0 && j > 0) {
    if (oldHashes[i - 1] === newHashes[j - 1]) {
      pairs.push([i - 1, j - 1]);
      i -= 1;
      j -= 1;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) i -= 1;
    else j -= 1;
  }
  return pairs.reverse();
}

function emit(changes, pointer, changeType, oldValue, newValue, noiseFlags = []) {
  changes.push({
    path: pointer || '/',
    change_type: changeType,
    old_value: oldValue,
    new_value: newValue,
    old_type: valueType(oldValue),
    new_type: valueType(newValue),
    noise_flags: noiseFlags,
  });
}

function diffArray(oldArray, newArray, pointer, changes) {
  if (equal(oldArray, newArray)) return;

  const identity = identityKey(oldArray, newArray);
  if (identity) {
    const oldMap = new Map(oldArray.map((item, index) => [`${item[identity]}`, { item, index }]));
    const newMap = new Map(newArray.map((item, index) => [`${item[identity]}`, { item, index }]));
    for (const [key, oldEntry] of oldMap) {
      const newEntry = newMap.get(key);
      if (!newEntry) {
        emit(changes, `${pointer}/${oldEntry.index}`, 'removed', oldEntry.item, null);
        continue;
      }
      diffValue(oldEntry.item, newEntry.item, `${pointer}/${newEntry.index}`, changes);
    }
    for (const [key, newEntry] of newMap) {
      if (!oldMap.has(key)) emit(changes, `${pointer}/${newEntry.index}`, 'added', null, newEntry.item);
    }
    return;
  }

  const allObjects = oldArray.length > 0 && newArray.length > 0 && oldArray.every(isPlainObject) && newArray.every(isPlainObject);
  if (allObjects && sameMultiset(oldArray, newArray)) {
    const oldHashes = oldArray.map(stableHash);
    const newHashes = newArray.map(stableHash);
    if (oldHashes.some((hash, index) => hash !== newHashes[index])) {
      emit(changes, pointer || '/', 'array_reorder', oldArray, newArray, ['array-reorder']);
      return;
    }
  }

  if (allObjects) {
    const pairs = lcsMatches(oldArray, newArray);
    if (pairs) {
      const oldMatched = new Set(pairs.map(([oldIndex]) => oldIndex));
      const newMatched = new Set(pairs.map(([, newIndex]) => newIndex));
      for (const [oldIndex, newIndex] of pairs) {
        diffValue(oldArray[oldIndex], newArray[newIndex], `${pointer}/${newIndex}`, changes);
      }
      for (let index = 0; index < oldArray.length; index += 1) {
        if (!oldMatched.has(index)) emit(changes, `${pointer}/${index}`, 'removed', oldArray[index], null);
      }
      for (let index = 0; index < newArray.length; index += 1) {
        if (!newMatched.has(index)) emit(changes, `${pointer}/${index}`, 'added', null, newArray[index]);
      }
      return;
    }
  }

  const max = Math.max(oldArray.length, newArray.length);
  for (let index = 0; index < max; index += 1) {
    if (index >= oldArray.length) emit(changes, `${pointer}/${index}`, 'added', null, newArray[index]);
    else if (index >= newArray.length) emit(changes, `${pointer}/${index}`, 'removed', oldArray[index], null);
    else diffValue(oldArray[index], newArray[index], `${pointer}/${index}`, changes);
  }
}

function diffObject(oldObject, newObject, pointer, changes) {
  const keys = new Set([...Object.keys(oldObject), ...Object.keys(newObject)]);
  for (const key of [...keys].sort()) {
    const childPointer = `${pointer}/${escapePointer(key)}`;
    if (!Object.prototype.hasOwnProperty.call(oldObject, key)) emit(changes, childPointer, 'added', null, newObject[key]);
    else if (!Object.prototype.hasOwnProperty.call(newObject, key)) emit(changes, childPointer, 'removed', oldObject[key], null);
    else diffValue(oldObject[key], newObject[key], childPointer, changes);
  }
}

function diffValue(oldValue, newValue, pointer, changes) {
  if (equal(oldValue, newValue)) return;
  const oldType = valueType(oldValue);
  const newType = valueType(newValue);
  if (oldType !== newType) {
    emit(changes, pointer || '/', 'type_changed', oldValue, newValue);
    return;
  }
  if (Array.isArray(oldValue)) {
    diffArray(oldValue, newValue, pointer, changes);
    return;
  }
  if (isPlainObject(oldValue)) {
    diffObject(oldValue, newValue, pointer, changes);
    return;
  }
  if (typeof oldValue === 'number' && typeof newValue === 'number') {
    const scale = Math.max(1, Math.abs(oldValue), Math.abs(newValue));
    const noise = Math.abs(oldValue - newValue) <= scale * 1e-9 ? ['float-precision'] : [];
    emit(changes, pointer || '/', 'modified', oldValue, newValue, noise);
    return;
  }
  emit(changes, pointer || '/', 'modified', oldValue, newValue);
}

export function diffValues(oldValue, newValue) {
  const changes = [];
  diffValue(oldValue, newValue, '', changes);
  return changes;
}

export function countObjectNodes(value) {
  if (Array.isArray(value)) return 1 + value.reduce((sum, item) => sum + countObjectNodes(item), 0);
  if (isPlainObject(value)) return 1 + Object.values(value).reduce((sum, item) => sum + countObjectNodes(item), 0);
  return 1;
}
