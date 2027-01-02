import { isEqual } from "../../src";

describe("`isEqual` util", () => {
  it("compares primitives with Object.is semantics", () => {
    expect(isEqual(1, 1)).toBe(true);
    expect(isEqual("a", "a")).toBe(true);
    expect(isEqual(1, "1")).toBe(false);
    expect(isEqual(null, void 0)).toBe(false);
    expect(isEqual(NaN, NaN)).toBe(true);
    expect(isEqual(+0, -0)).toBe(false);
  });

  it("compares arrays and nested objects", () => {
    expect(isEqual([1, { a: [2, 3] }], [1, { a: [2, 3] }])).toBe(true);
    expect(isEqual([1, 2], [1, 2, 3])).toBe(false);
    expect(isEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    expect(isEqual({ a: 1 }, { a: 1, b: void 0 })).toBe(false);
    expect(isEqual({ a: 1 }, { a: 2 })).toBe(false);
  });

  it("compares functions by reference only", () => {
    const fn = () => {};
    expect(isEqual(fn, fn)).toBe(true);
    expect(isEqual(() => {}, () => {})).toBe(false);
  });

  it("compares Date and RegExp by value", () => {
    expect(isEqual(new Date(1000), new Date(1000))).toBe(true);
    expect(isEqual(new Date(1000), new Date(2000))).toBe(false);
    expect(isEqual(/a/gi, /a/gi)).toBe(true);
    expect(isEqual(/a/g, /a/i)).toBe(false);
  });

  it("compares Map values deeply and Map/Set membership with SameValueZero", () => {
    expect(isEqual(new Map([["a", { x: 1 }]]), new Map([["a", { x: 1 }]]))).toBe(true);
    expect(isEqual(new Map([["a", 1]]), new Map([["a", 2]]))).toBe(false);
    expect(isEqual(new Map([["a", 1]]), new Map([["b", 1]]))).toBe(false);
    expect(isEqual(new Set([1, 2]), new Set([2, 1]))).toBe(true);
    expect(isEqual(new Set([1]), new Set([2]))).toBe(false);
    expect(isEqual(new Set([{ a: 1 }]), new Set([{ a: 1 }]))).toBe(false);
  });

  it("requires identical prototypes", () => {
    class Foo {
      value = 1;
    }
    class Bar {
      value = 1;
    }
    expect(isEqual(new Foo(), new Foo())).toBe(true);
    expect(isEqual(new Foo(), new Bar())).toBe(false);
    expect(isEqual(new Foo(), { value: 1 })).toBe(false);
  });

  it("handles circular references", () => {
    const a: Record<string, unknown> = { name: "a" };
    a.self = a;
    const b: Record<string, unknown> = { name: "a" };
    b.self = b;
    expect(isEqual(a, b)).toBe(true);
    expect(isEqual(a, { name: "a", self: { name: "b" } })).toBe(false);
  });

  it("ignores React element _owner", () => {
    const element = (owner: unknown) => ({
      $$typeof: Symbol.for("react.element"),
      type: "div",
      key: null,
      ref: null,
      props: { children: "hi" },
      _owner: owner,
    });
    expect(isEqual(element({ fiber: 1 }), element({ fiber: 2 }))).toBe(true);
  });
});
