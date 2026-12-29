import { test } from "node:test";
import assert from "node:assert/strict";
import { nowIn, isOpen } from "../src/hours.js";

// 2026-12-02 (Wednesday) 04:30 UTC = 10:30 in Dhaka, Tuesday 23:30 in New York.
const d = new Date("2026-12-02T04:30:00Z");
const week = (range) => ({ sunday: range, monday: range, tuesday: range, wednesday: range, thursday: range, friday: range, saturday: range });

test("weekday and time in a timezone", () => {
  assert.deepEqual(nowIn("Asia/Dhaka", d), { day: 3, secs: 37800 });
  assert.deepEqual(nowIn("America/New_York", d), { day: 2, secs: 84600 });
});
test("open inside the range, closed outside", () => {
  assert.equal(isOpen(week("09:00-17:00"), "Asia/Dhaka", d), true);
  assert.equal(isOpen(week("11:00-17:00"), "Asia/Dhaka", d), false);
  assert.equal(isOpen(week("09:00-17:00"), "America/New_York", d), false);
});
test("the plugin's default 00:00-23:59 means open all day, including the last minute", () => {
  assert.equal(isOpen(week("00:00-23:59"), "America/New_York", new Date("2026-12-03T04:59:30Z")), true);
});
test("no hours configured means always open; a blank day means closed", () => {
  assert.equal(isOpen({}, "", d), true);
  assert.equal(isOpen(null, "", d), true);
  assert.equal(isOpen({ wednesday: "" }, "Asia/Dhaka", d), false);
});
test("unknown timezone falls back without throwing", () => {
  assert.equal(typeof isOpen(week("00:00-23:59"), "Not/AZone", d), "boolean");
});
