// The CSV writer: every text cell is made safe for a spreadsheet.
const test = require("node:test");
const assert = require("node:assert/strict");
const Csv = require("../csv.js");

for (const [value, expected] of [
  ["=SUM(A1:A9)", "'=SUM(A1:A9)"], ["+1+1", "'+1+1"], ["-2+3", "'-2+3"], ["@SUM(1)", "'@SUM(1)"], ["\t=1", "'\t=1"], ["\r=1", "'\r=1"],
  ['=HYPERLINK("http://bad.example")', "'=HYPERLINK(\"http://bad.example\")"], ["=cmd|' /C calc'!A0", "'=cmd|' /C calc'!A0"],
]) {
  test(`a cell that starts like a formula gets a leading apostrophe: ${JSON.stringify(value)}`, () => {
    assert.equal(Csv.safeCell(value), expected);
  });
}

test("ordinary text is left as it is", () => {
  for (const value of ["Summary", "2027-01", "Jan 2027", "Short by $5", "3 (2.64 before rounding up)", "a=b", "1+1", ""]) assert.equal(Csv.safeCell(value), value);
});

test("real numbers are written as numbers, negative ones too", () => {
  assert.equal(Csv.safeCell(5), "5");
  assert.equal(Csv.safeCell(-5), "-5");
  assert.equal(Csv.safeCell(0.25), "0.25");
  assert.equal(Csv.safeCell(1e12), "1000000000000");
});

test("a number given as text is treated as text", () => {
  assert.equal(Csv.safeCell("-5"), "'-5");
  assert.equal(Csv.safeCell("+5"), "'+5");
});

test("nothing, and a number that is not finite, become safe text", () => {
  assert.equal(Csv.safeCell(null), "");
  assert.equal(Csv.safeCell(undefined), "");
  assert.equal(Csv.safeCell(NaN), "NaN");
  assert.equal(Csv.safeCell(-Infinity), "'-Infinity");
});

test("cells with a comma, a quote or a line break are quoted", () => {
  assert.equal(Csv.serialize([["a,b", 'say "hi"', "two\nlines", "plain"]]), '"a,b","say ""hi""","two\nlines",plain');
});

test("rows are joined with a carriage return and a line feed", () => {
  assert.equal(Csv.serialize([["a", 1], ["b", 2]]), "a,1\r\nb,2");
  assert.equal(Csv.serialize([]), "");
});

test("a formula cell is made safe before it is quoted", () => {
  assert.equal(Csv.serialize([['=HYPERLINK("x","y")']]), '"\'=HYPERLINK(""x"",""y"")"');
});

test("no cell of a written file starts with a formula character", () => {
  const text = Csv.serialize([["=1", "+1", "-1", "@1", "\t1"], ["ok", -3, 4, "", null]]);
  text.split("\r\n").forEach((line) => {
    line.split(",").forEach((cell) => assert.doesNotMatch(cell, /^"?[=+@\t]/));
  });
  assert.match(text, /^'=1,'\+1,'-1,'@1,'\t1\r\nok,-3,4,,$/);
});
