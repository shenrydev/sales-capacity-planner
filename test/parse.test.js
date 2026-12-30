// Reading what is typed: a number, a month and a list of numbers.
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../parse.js");

const m = (year, month) => year * 12 + month - 1;

for (const [text, expected] of [
  ["5", 5], ["0", 0], ["1200000", 1200000], ["1,200,000", 1200000], ["1 200 000", 1200000], ["$1,200,000", 1200000], ["$ 950", 950],
  ["\u20ac900", 900], ["\u00a31,000", 1000], ["CA$5", 5], ["A$5", 5], ["85%", 85], ["85 %", 85], ["0.5", 0.5], [".5", 0.5], ["5.", 5],
  ["  42  ", 42], ["12,500.75", 12500.75], ["007", 7],
]) {
  test(`the number ${JSON.stringify(text)} is read as ${expected}`, () => {
    assert.equal(P.number(text), expected);
  });
}

test("a blank number is null, and so is anything that is not text", () => {
  for (const value of ["", "   ", null, undefined, 5, {}, []]) assert.equal(P.number(value), null);
});

for (const text of [
  "abc", "-5", "+5", "1e3", "1,5", "1,2345", "12,34,567", "1.2.3", "5 5", "0x10", "Infinity", "NaN", "=1+1", "<script>alert(1)</script>", "5;", "1_000",
  "$", "%", "5%%", "1".repeat(41), "\u0661\u0662",
]) {
  test(`the number ${JSON.stringify(text.slice(0, 30))} is refused`, () => {
    assert.ok(Number.isNaN(P.number(text)));
  });
}

for (const [text, year, month] of [
  ["2027-03", 2027, 3], ["2027-3", 2027, 3], ["2027/03", 2027, 3], ["2027.03", 2027, 3], ["3/2027", 2027, 3], ["03/2027", 2027, 3], ["03-2027", 2027, 3],
  ["3.2027", 2027, 3], ["Mar 2027", 2027, 3], ["mar 2027", 2027, 3], ["MAR 2027", 2027, 3], ["March 2027", 2027, 3], ["Mar. 2027", 2027, 3],
  ["Mar, 2027", 2027, 3], ["  Dec 2026 ", 2026, 12], ["September 2028", 2028, 9], ["1990-01", 1990, 1], ["2100-12", 2100, 12], ["May 2027", 2027, 5],
]) {
  test(`the month ${JSON.stringify(text)} is read as ${year}-${month}`, () => {
    assert.equal(P.month(text), m(year, month));
  });
}

test("a blank month is null, and so is anything that is not text", () => {
  for (const value of ["", "  ", null, undefined, 24324, {}]) assert.equal(P.month(value), null);
});

for (const text of [
  "2027", "2027-13", "2027-00", "13/2027", "0/2027", "1989-12", "2101-01", "Marc 2027", "Foo 2027", "2027-03-15", "3/15/2027", "March", "27-03",
  "next month", "<img src=x onerror=alert(1)>", "2027-03x", "Mar 27", "Sept 2027", "2027 Mar", "9".repeat(41),
]) {
  test(`the month ${JSON.stringify(text.slice(0, 30))} is refused`, () => {
    assert.ok(Number.isNaN(P.month(text)));
  });
}

test("monthIndex counts months from year zero and refuses what is out of range", () => {
  assert.equal(P.monthIndex(2027, 1), 2027 * 12);
  assert.equal(P.monthIndex(2027, 12) + 1, P.monthIndex(2028, 1));
  assert.ok(Number.isNaN(P.monthIndex(2027, 0)));
  assert.ok(Number.isNaN(P.monthIndex(2027, 13)));
  assert.ok(Number.isNaN(P.monthIndex(1989, 6)));
  assert.ok(Number.isNaN(P.monthIndex(2101, 6)));
});

for (const [text, expected] of [
  ["0, 25, 50, 75, 100", [0, 25, 50, 75, 100]], ["0,25,50", [0, 25, 50]], ["0 25 50", [0, 25, 50]], ["0;25;50", [0, 25, 50]], ["0\n25\n50", [0, 25, 50]],
  ["50", [50]], ["0%, 50%, 100%", [0, 50, 100]], ["0.8, .9, 1.25", [0.8, 0.9, 1.25]], [" , 5 , ", [5]], ["1,,2", [1, 2]],
]) {
  test(`the list ${JSON.stringify(text)} is read`, () => {
    assert.deepEqual(P.list(text, 36), { values: expected, bad: false });
  });
}

test("a blank list is empty and not bad", () => {
  for (const value of ["", "   ", null, undefined, 5]) assert.deepEqual(P.list(value, 36), { values: [], bad: false });
});

for (const text of ["0, abc, 50", "0, -25, 50", "1e2", "0, 25, <script>", "=SUM(A1)", "1.2.3", "5%%", "1,2,3,4", "1".repeat(601), "0.1234567", "1234567890"]) {
  test(`the list ${JSON.stringify(text.slice(0, 30))} is refused whole`, () => {
    assert.deepEqual(P.list(text, 3), { values: [], bad: true });
  });
}

test("a list may hold as many items as its limit and no more", () => {
  const twelve = "1,1,1,1,1,1,1,1,1,1,1,1";
  assert.equal(P.list(twelve, 12).values.length, 12);
  assert.equal(P.list(twelve + ",1", 12).bad, true);
});
