import { isArray } from "../is/is-array";
import { isFunction } from "../is/is-function";
import { isMap } from "../is/is-map";
import { isObject } from "../is/is-object";
import { isSet } from "../is/is-set";

const _isEqual = (a: unknown, b: unknown, seen: WeakMap<object, WeakSet<object>>): boolean => {
  // primitives, same reference, NaN, symbol
  if (Object.is(a, b)) return true;

  // one of them is not an object (or is null)
  if (!isObject(a) || !isObject(b)) return false;

  // functions are compared by reference only
  if (isFunction(a) || isFunction(b)) return false;

  // circular reference: this pair is already being compared
  const compared = seen.get(a);
  if (compared?.has(b)) return true;
  if (compared) {
    compared.add(b);
  } else {
    seen.set(a, new WeakSet([b]));
  }

  // different prototypes (different constructor, array vs object, etc.)
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;

  if (a instanceof Date && b instanceof Date) {
    return Object.is(a.getTime(), b.getTime());
  }

  if (a instanceof RegExp && b instanceof RegExp) {
    return a.source === b.source && a.flags === b.flags;
  }

  if (isArray(a) && isArray(b)) {
    return (
      a.length === b.length &&
      a.every((_value: unknown, index: number) => _isEqual(_value, b[index], seen))
    );
  }

  if (isMap(a) && isMap(b)) {
    if (a.size !== b.size) return false;
    return Array.from(a.entries()).every(
      ([_key, _value]) => b.has(_key) && _isEqual(_value, b.get(_key), seen),
    );
  }

  if (isSet(a) && isSet(b)) {
    if (a.size !== b.size) return false;
    return Array.from(a.values()).every((_value) => b.has(_value));
  }

  const _a = a as Record<string, unknown>;
  const _b = b as Record<string, unknown>;
  const _keys = Object.keys(_a);
  if (_keys.length !== Object.keys(_b).length) return false;

  return _keys.every(
    (_key) =>
      Object.prototype.hasOwnProperty.call(_b, _key) &&
      (("$$typeof" in _a && _key === "_owner") || _isEqual(_a[_key], _b[_key], seen)),
  );
};

/**
 * @author murukal
 *
 * @description
 * deep compare two values
 */
export const isEqual = (a: unknown, b: unknown): boolean => {
  return _isEqual(a, b, new WeakMap());
};
