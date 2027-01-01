import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useScrollLocker } from "../../src";

// ---------------------------------------------------------------------------
// Mock isOverflow — jsdom doesn't compute scroll dimensions (always 0),
// so we mock it to control the isOverflow check in lock().
// ---------------------------------------------------------------------------
const { isOverflow: _isOverflow } = vi.hoisted(() => ({
  isOverflow: vi.fn(() => false),
}));

vi.mock("../../src/is/is-overflow", () => ({
  isOverflow: _isOverflow,
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("useScrollLocker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.removeAttribute("style");
  });

  it("does nothing when isLock=false", () => {
    const { unmount } = renderHook(() => useScrollLocker(false));
    unmount();
  });

  it("lock returns early when body is not overflowing", () => {
    _isOverflow.mockReturnValue(false);

    const { unmount } = renderHook(() => useScrollLocker(true));
    expect(document.body.style.overflow).toBe("");

    unmount();
  });

  it("locks body when overflowing: sets overflow hidden", () => {
    _isOverflow.mockReturnValue(true);

    const { unmount } = renderHook(() => useScrollLocker(true));

    expect(document.body.style.overflow).toBe("hidden");

    unmount();
  });

  it("uses cached barSize on subsequent locks", () => {
    _isOverflow.mockReturnValue(true);

    const { rerender, unmount } = renderHook(
      ({ isLock }) => useScrollLocker(isLock),
      { initialProps: { isLock: true } },
    );

    rerender({ isLock: false });
    rerender({ isLock: true });
    expect(document.body.style.overflow).toBe("hidden");

    unmount();
  });

  it("unlock restores previous overflow style", () => {
    _isOverflow.mockReturnValue(true);
    const prevOverflow = document.body.style.overflow;

    const { rerender, unmount } = renderHook(
      ({ isLock }) => useScrollLocker(isLock),
      { initialProps: { isLock: true } },
    );

    expect(document.body.style.overflow).toBe("hidden");

    rerender({ isLock: false });
    expect(document.body.style.overflow).toBe(prevOverflow);

    unmount();
  });

  it("cleanup unlocks on unmount", () => {
    _isOverflow.mockReturnValue(true);

    const { unmount } = renderHook(() => useScrollLocker(true));
    expect(document.body.style.overflow).toBe("hidden");

    unmount();
    expect(document.body.style.overflow).not.toBe("hidden");
    expect(_isOverflow).toHaveBeenCalled();
  });

  it("keeps body locked until every nested locker unmounts", () => {
    _isOverflow.mockReturnValue(true);

    const outer = renderHook(() => useScrollLocker(true));
    const inner = renderHook(() => useScrollLocker(true));
    expect(document.body.style.overflow).toBe("hidden");

    inner.unmount();
    expect(document.body.style.overflow).toBe("hidden");

    outer.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("does not unlock an outer lock when a nested hook mounts with isLock=false", () => {
    _isOverflow.mockReturnValue(true);

    const outer = renderHook(() => useScrollLocker(true));
    expect(document.body.style.overflow).toBe("hidden");

    const inner = renderHook(() => useScrollLocker(false));
    inner.unmount();
    expect(document.body.style.overflow).toBe("hidden");

    outer.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("allows locking again after all hooks unmount", () => {
    _isOverflow.mockReturnValue(true);

    const first = renderHook(() => useScrollLocker(true));
    expect(document.body.style.overflow).toBe("hidden");
    first.unmount();

    const second = renderHook(() => useScrollLocker(true));
    expect(document.body.style.overflow).toBe("hidden");
    second.unmount();
  });

  it("does not unlock when isLock=false unmounts while outer lock is active", () => {
    _isOverflow.mockReturnValue(true);

    const outer = renderHook(() => useScrollLocker(true));
    const inner = renderHook(() => useScrollLocker(false));

    inner.unmount();
    expect(document.body.style.overflow).toBe("hidden");

    outer.unmount();
  });
});
