import { renderHook } from "@testing-library/react";
import { useDeepCompareEffect } from "../../src";

describe("useDeepCompareEffect", () => {
  it("runs effect on mount", () => {
    const effect = vi.fn();
    renderHook(() => useDeepCompareEffect(effect, [{ a: 1 }]));
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it("does not rerun when deps are newly allocated but deeply equal", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(
      ({ value }) => useDeepCompareEffect(effect, [[1, { a: value }]]),
      { initialProps: { value: 1 } },
    );
    expect(effect).toHaveBeenCalledTimes(1);

    rerender({ value: 1 });
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it("reruns when deps deeply change", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(
      ({ value }) => useDeepCompareEffect(effect, [{ a: value }]),
      { initialProps: { value: 1 } },
    );
    expect(effect).toHaveBeenCalledTimes(1);

    rerender({ value: 2 });
    expect(effect).toHaveBeenCalledTimes(2);
  });

  it("runs every render when deps is omitted", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(() => useDeepCompareEffect(effect));
    expect(effect).toHaveBeenCalledTimes(1);

    rerender();
    expect(effect).toHaveBeenCalledTimes(2);
  });

  it("runs once when deps is empty", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(() => useDeepCompareEffect(effect, []));
    rerender();
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it("calls cleanup on unmount and before rerun", () => {
    const cleanup = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ value }) => useDeepCompareEffect(() => cleanup, [value]),
      { initialProps: { value: 1 } },
    );

    rerender({ value: 2 });
    expect(cleanup).toHaveBeenCalledTimes(1);

    unmount();
    expect(cleanup).toHaveBeenCalledTimes(2);
  });

  it("uses the latest callback when deps change", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(
      ({ value, callback }) => useDeepCompareEffect(callback, [value]),
      { initialProps: { value: 1, callback: first } },
    );
    expect(first).toHaveBeenCalledTimes(1);

    rerender({ value: 1, callback: second });
    expect(second).not.toHaveBeenCalled();

    rerender({ value: 2, callback: second });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
