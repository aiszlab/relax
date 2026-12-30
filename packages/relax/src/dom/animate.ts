import { isFunction } from "../is/is-function";
import { isVoid } from "../is/is-void";

/**
 * @description
 * animate element with Web Animations API, and keep the final keyframe styles
 * css properties in keyframes should be named in kebab-case, e.g. `background-color`
 */
export const animate = async (
  element: HTMLElement,
  keyframes: Keyframe[],
  { fill = "both", ...options }: KeyframeAnimationOptions = {},
): Promise<void> => {
  if (keyframes.length === 0) return Promise.resolve();

  // commit target keyframe styles to inline style before playing
  // so the element will not flash back to previous styles after animation ends
  const targetKeyframe = keyframes.at(-1);

  if (targetKeyframe) {
    Object.entries(targetKeyframe).forEach(([property, value]) => {
      if (isVoid(value)) return;
      element.style.setProperty(property, String(value));
    });
  }

  // fallback: apply final styles directly when Web Animations API is unavailable
  if (!isFunction(element.animate)) return Promise.resolve();

  const animation = element.animate(keyframes, { ...options, fill });

  return await animation.finished
    .then(() => void 0)
    .catch(() => void 0)
    .finally(() => {
      animation.cancel();
    });
};
