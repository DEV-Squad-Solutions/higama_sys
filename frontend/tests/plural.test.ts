import { test } from "node:test";
import assert from "node:assert/strict";
import { arCount } from "../src/app/lib/plural.ts";

const R = { one: "نتيجة", two: "نتيجتان", few: "نتائج", many: "نتيجة" };

test("1 → نتيجة", () => assert.equal(arCount(1, R), "1 نتيجة"));
test("2 → نتيجتان", () => assert.equal(arCount(2, R), "2 نتيجتان"));
test("3–10 → نتائج", () => {
  for (let n = 3; n <= 10; n++) assert.equal(arCount(n, R), `${n} نتائج`, `n=${n}`);
});
test("11–99 → نتيجة", () => {
  for (const n of [11, 12, 19, 20, 25, 99]) assert.equal(arCount(n, R), `${n} نتيجة`, `n=${n}`);
});
test("0 and 100+ follow the last two digits", () => {
  assert.equal(arCount(0, R), "0 نتيجة");
  assert.equal(arCount(100, R), "100 نتيجة");
  assert.equal(arCount(101, R), "101 نتيجة");
  assert.equal(arCount(102, R), "102 نتيجتان");
  assert.equal(arCount(103, R), "103 نتائج");
  assert.equal(arCount(110, R), "110 نتائج");
  assert.equal(arCount(111, R), "111 نتيجة");
});
test("digits are Latin and negatives use the absolute count", () => {
  assert.equal(arCount(4, R), "4 نتائج");
  assert.equal(arCount(-3, R), "3 نتائج");
  assert.match(arCount(7, R), /^[0-9]+ /);
});
