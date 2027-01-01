/**
 * @author murukal
 *
 * @description
 * if is overflow
 */
export function isOverflow(element: HTMLElement = document.body) {
  if (element === document.body) {
    // Do not require a classic scrollbar (innerWidth > offsetWidth):
    // overlay-scrollbar platforms (iOS/Android/macOS) scroll without reducing width.
    return (
      Math.max(document.body.scrollHeight, document.documentElement.scrollHeight) >
      (window.innerHeight || document.documentElement.clientHeight)
    );
  }

  return element.scrollHeight > element.clientHeight;
}
