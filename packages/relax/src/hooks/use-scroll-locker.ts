/** @author murukal */
import { useLayoutEffect } from "react";
import { isOverflow } from "../is/is-overflow";
import { setStyle } from "../utils/set-style";

type ScrollBarSize = {
  width: number;
  height: number;
};

class ScrollLocker {
  // singleton mode
  static #scrollLocker: ScrollLocker | null = null;
  // bar size
  #barSize: ScrollBarSize | null = null;
  // lock references per element, so nested hooks share one lock
  #references: Map<Element, number> = new Map();
  // locked elements, with previous styles
  #locked: Map<Element, Partial<CSSStyleDeclaration>> = new Map();

  constructor() {
    return (ScrollLocker.#scrollLocker ??= this);
  }

  get barSize() {
    if (this.#barSize) return this.#barSize;

    // how to calculate dom scroll bar size
    // create a backend dom element, set force scrollable
    const _target = document.createElement("div");
    _target.style.position = "absolute";
    _target.style.left = "0";
    _target.style.top = "0";
    _target.style.width = "100vw";
    _target.style.height = "100vh";
    _target.style.overflow = "scroll";

    // calculate, then clear
    document.body.appendChild(_target);
    this.#barSize = {
      width: _target.offsetWidth - _target.clientWidth,
      height: _target.offsetHeight - _target.clientHeight,
    };
    document.body.removeChild(_target);
    return this.#barSize;
  }

  lock(element: HTMLElement = document.body) {
    // keep one reference for every hook call, including nested overlays
    this.#references.set(element, (this.#references.get(element) ?? 0) + 1);

    // if locked, do not lock again
    if (this.#locked.has(element)) return;

    // if target is not scrollable, do not lock
    if (!isOverflow(element)) return;

    this.#locked.set(
      element,
      setStyle(element, {
        overflow: "hidden",
        width: `calc(100% - ${this.barSize.width}px)`,
      }),
    );
  }

  unlock(element: HTMLElement = document.body) {
    const count = this.#references.get(element) ?? 0;

    // not locked, no need to unlock
    if (count <= 0) return;

    if (count > 1) {
      this.#references.set(element, count - 1);
      return;
    }

    this.#references.delete(element);

    // not locked, no need to unlock
    if (!this.#locked.has(element)) return;

    // reset style, in lock, some styles are set
    setStyle(element, this.#locked.get(element));
    this.#locked.delete(element);
  }
}

/**
 * @description
 * reference-counted body scroll lock hook, nested overlays share one lock
 */
export const useScrollLocker = (isLock: boolean = false) => {
  useLayoutEffect(() => {
    if (!isLock) return;

    const scrollLocker = new ScrollLocker();
    scrollLocker.lock(document.body);

    return () => {
      scrollLocker.unlock(document.body);
    };
  }, [isLock]);
};
