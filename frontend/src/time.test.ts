import { test, expect } from "vitest";
import { seconds, newer } from "./time";
test("round up and clamp at the deadline", () => {
  expect(seconds(1501, 501)).toBe(1);
  expect(seconds(501, 502)).toBe(0);
  expect(seconds(null, 1)).toBeNull();
});
test("discard stale views", () => {
  expect(newer(4, 5)).toBe(false);
  expect(newer(6, 5)).toBe(true);
});
