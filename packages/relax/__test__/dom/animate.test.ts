import { animate } from "../../src/dom";

describe("dom/animate", () => {
  it("commits final keyframe styles when element.animate is unavailable", async () => {
    const element = document.createElement("div");

    await animate(element, [
      { opacity: 0, "background-color": "red" },
      { opacity: 1, "background-color": "blue" },
    ]);

    expect(element.style.opacity).toBe("1");
    expect(element.style.backgroundColor).toBe("blue");
  });

  it("plays keyframes with fill both and cancels after finishing", async () => {
    const element = document.createElement("div");
    const cancel = vi.fn();
    const play = vi.fn().mockReturnValue({
      finished: Promise.resolve(),
      cancel,
    } as unknown as Animation);
    Object.assign(element, { animate: play });

    const keyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1, offset: 1 }];
    await animate(element, keyframes, { duration: 200, easing: "ease-out" });

    expect(play).toHaveBeenCalledWith(keyframes, {
      duration: 200,
      easing: "ease-out",
      fill: "both",
    });
    expect(element.style.opacity).toBe("1");
    expect(element.style.getPropertyValue("offset")).toBe("");
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("resolves when the animation is cancelled", async () => {
    const element = document.createElement("div");
    const cancel = vi.fn();
    let rejectFinished!: (reason?: unknown) => void;
    const finished = new Promise<Animation>((_, reject) => {
      rejectFinished = reject;
    });
    const play = vi.fn().mockReturnValue({ finished, cancel } as unknown as Animation);
    Object.assign(element, { animate: play });

    const animation = animate(element, [{ opacity: 0 }, { opacity: 1 }], { duration: 100 });
    rejectFinished(new Error("cancelled"));

    await expect(animation).resolves.toBeUndefined();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("keeps custom properties and ignores non-css keyframe keys", async () => {
    const element = document.createElement("div");

    await animate(element, [{ "--opacity": 0 }, { "--opacity": 1, easing: "linear" }]);

    expect(element.style.getPropertyValue("--opacity")).toBe("1");
    expect(element.style.getPropertyValue("easing")).toBe("");
  });
});
