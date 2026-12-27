import { isFunction } from "../is/is-function";

/**
 * @description
 * keyframe keys that are not css properties
 */
const RESERVED_KEYS = new Set(["offset", "easing", "composite", "computedOffset"]);

/**
 * @description
 * convert camelCase css property to kebab-case
 */
const toCssProperty = (property: string) => {
  if (property.startsWith("--")) return property;
  return property.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
};

/**
 * @description
 * animate element with Web Animations API, and keep the final keyframe styles
 */
export const animate = (
  element: HTMLElement,
  keyframes: Keyframe[],
  { fill = "both", ...options }: KeyframeAnimationOptions = {},
): Promise<void> => {
  if (keyframes.length === 0) return Promise.resolve();

  // commit final keyframe styles to inline style before playing
  // so the element will not flash back to previous styles after animation ends
  const finalKeyframe = keyframes.at(-1);

  if (finalKeyframe) {
    Object.entries(finalKeyframe).forEach(([property, value]) => {
      if (RESERVED_KEYS.has(property) || value === null || value === undefined) return;
      element.style.setProperty(toCssProperty(property), String(value));
    });
  }

  // fallback: apply final styles directly when Web Animations API is unavailable
  if (!isFunction(element.animate)) return Promise.resolve();

  const animation = element.animate(keyframes, { ...options, fill });

  return animation.finished
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      animation.cancel();
    });
};
