// Writing money, counts, reps, percents and months.
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../format.js");

const m = (year, month) => year * 12 + month - 1;

test("count puts commas between the thousands and rounds to a whole number", () => {
  assert.equal(F.count(0), "0");
  assert.equal(F.count(999), "999");
  assert.equal(F.count(1000), "1,000");
  assert.equal(F.count(1234567.4), "1,234,567");
  assert.equal(F.count(2.5), "3");
  assert.equal(F.count(-1500), "-1,500");
  assert.equal(F.count(-0.2), "0");
  assert.equal(F.count(1e12), "1,000,000,000,000");
});

test("count gives nothing for what is not a number", () => {
  for (const value of [NaN, Infinity, null, undefined, "5", {}]) assert.equal(F.count(value), "");
});

test("a number too large to write in digits is left as it is", () => {
  assert.equal(F.count(1e30), "1e+30");
});

test("money puts the sign of the currency in front", () => {
  assert.equal(F.money(1234567.89, "USD"), "$1,234,568");
  assert.equal(F.money(500, "EUR"), "\u20ac500");
  assert.equal(F.money(500, "GBP"), "\u00a3500");
  assert.equal(F.money(500, "CAD"), "CA$500");
  assert.equal(F.money(500, "AUD"), "A$500");
  assert.equal(F.money(-500, "USD"), "-$500");
  assert.equal(F.money(0, "USD"), "$0");
});

test("an unknown currency, or one named like a built-in property, falls back to the dollar", () => {
  for (const code of ["XYZ", "", null, undefined, "__proto__", "constructor", "toString", "<script>"]) assert.equal(F.money(5, code), "$5", String(code));
  assert.equal(F.money(NaN, "USD"), "");
});

test("decimal keeps at most two places and drops zeros at the end", () => {
  assert.equal(F.decimal(8), "8");
  assert.equal(F.decimal(7.25), "7.25");
  assert.equal(F.decimal(7.2), "7.2");
  assert.equal(F.decimal(7.204), "7.2");
  assert.equal(F.decimal(7.205), "7.21");
  assert.equal(F.decimal(0.5), "0.5");
  assert.equal(F.decimal(0.004), "0");
  assert.equal(F.decimal(2.6359), "2.64");
  assert.equal(F.decimal(1234.5), "1,234.5");
  assert.equal(F.decimal(999999999999.99), "999,999,999,999.99");
  assert.equal(F.decimal(-1.5), "-1.5");
  assert.equal(F.decimal(-0.001), "0");
  assert.equal(F.decimal(NaN), "");
  assert.equal(F.decimal("7"), "");
});

test("decimal leaves a number too large for digits as it is", () => {
  assert.equal(F.decimal(1e30), "1e+30");
});

test("percent keeps at most one decimal place", () => {
  assert.equal(F.percent(25), "25%");
  assert.equal(F.percent(33.333), "33.3%");
  assert.equal(F.percent(0), "0%");
  assert.equal(F.percent(150), "150%");
  assert.equal(F.percent(1.25), "1.3%");
  assert.equal(F.percent(NaN), "");
});

test("a month number is written with its name and year", () => {
  assert.equal(F.month(m(2027, 1)), "Jan 2027");
  assert.equal(F.month(m(2027, 12)), "Dec 2027");
  assert.equal(F.month(m(2026, 12) + 1), "Jan 2027");
  assert.equal(F.month(m(1990, 6)), "Jun 1990");
  assert.equal(F.month(NaN), "");
  assert.equal(F.month(null), "");
  assert.equal(F.month(undefined), "");
});

test("a month number is written as a year and two digits", () => {
  assert.equal(F.isoMonth(m(2027, 1)), "2027-01");
  assert.equal(F.isoMonth(m(2027, 12)), "2027-12");
  assert.equal(F.isoMonth(m(2026, 9)), "2026-09");
  assert.equal(F.isoMonth(undefined), "");
  assert.equal(F.isoMonth("2027-01"), "");
});

test("every month of a year is named in order", () => {
  const names = [];
  for (let i = 1; i <= 12; i++) names.push(F.month(m(2027, i)).slice(0, 3));
  assert.deepEqual(names, F.MONTHS);
});

test("plural picks the word by the count", () => {
  assert.equal(F.plural(1, "hire", "hires"), "1 hire");
  assert.equal(F.plural(2, "hire", "hires"), "2 hires");
  assert.equal(F.plural(0, "hire", "hires"), "0 hires");
  assert.equal(F.plural(1500, "hire", "hires"), "1,500 hires");
});
