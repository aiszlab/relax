import { type DependencyList, useEffect, useRef } from "react";
import type { ThenableEffectCallback } from "@aiszlab/relax/types";
import { isUndefined } from "../is/is-undefined";
import { effect } from "../utils/effect";
import { isEqual } from "../utils/is-equal";

/**
 * @author murukal
 *
 * @description
 * `useEffect` that compares deps deeply
 */
export const useDeepCompareEffect = (callback: ThenableEffectCallback, deps?: DependencyList) => {
  const ref = useRef<DependencyList | undefined>(void 0);
  const signalRef = useRef(0);

  if (isUndefined(deps) || !isEqual(deps, ref.current)) {
    signalRef.current += 1;
  }

  // reset deps
  ref.current = deps;

  useEffect(() => {
    return effect(callback);
  }, [signalRef.current]);
};
