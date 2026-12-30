// The words: the verdict, the tables, the working, the Markdown summary and
// the rows of the CSV download.
const test = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../capacity.js");
const Report = require("../report.js");
const Csv = require("../csv.js");
const F = require("../format.js");

const m = (year, month) => year * 12 + month - 1;
const JAN = m(2027, 1);
const BASE = { startMonth: JAN, quota: 1200000, attainment: 100, rampedReps: 10 };
const plan = (extra) => Calc.calculate(Object.assign({}, BASE, extra));
const verdict = (extra, currency) => Report.verdict(plan(extra), currency || "USD", F);

test("with nothing typed the verdict asks for the three basics", () => {
  assert.equal(Report.verdict(Calc.calculate({}), "USD", F), "Type the first month of the period, the quota for a ramped rep and the attainment you expect to see the plan.");
});

test("the verdict asks only for what is still missing", () => {
  assert.equal(Report.verdict(Calc.calculate({ startMonth: JAN, quota: 5 }), "USD", F), "Type the attainment you expect to see the plan.");
  assert.equal(Report.verdict(Calc.calculate({ startMonth: JAN }), "USD", F), "Type the quota for a ramped rep and the attainment you expect to see the plan.");
});

test("with no target the verdict gives the capacity and asks for a target", () => {
  assert.equal(verdict({}), "Expected bookings for Jan 2027 to Dec 2027 are $12,000,000. Type a target to see the gap.");
});

test("the verdict for a plan over its target", () => {
  assert.equal(verdict({ target: 11000000 }), "On plan. Expected bookings of $12,000,000 are $1,000,000 over the target. No more hires are needed.");
});

test("the verdict for a plan that meets its target exactly", () => {
  assert.equal(verdict({ target: 12000000 }), "On plan. Expected bookings of $12,000,000 meet the target. No more hires are needed.");
});

test("the verdict for a gap that takes a whole number of hires", () => {
  assert.equal(verdict({ target: 13200000 }), "Short by $1,200,000. You need 1 more hire starting in Jan 2027.");
});

test("the verdict shows the figure before rounding up", () => {
  assert.equal(verdict({ target: 13500000 }), "Short by $1,500,000. You need 2 more hires starting in Jan 2027 (1.25 before rounding up).");
});

test("the verdict names the earliest month a hire can start", () => {
  assert.equal(verdict({ target: 13200000, earliestHire: m(2027, 4) }), "Short by $1,200,000. You need 2 more hires starting in Apr 2027 (1.33 before rounding up).");
});

test("the verdict says when it is too late in the period", () => {
  assert.equal(
    verdict({ target: 13200000, ramp: [0, 50], earliestHire: m(2027, 12) }),
    "Short by $1,200,000. It is too late in this period for a new hire to help: one who starts in Dec 2027 or later books nothing before the end of Dec 2027."
  );
});

test("the verdict says when the earliest start is after the period", () => {
  assert.equal(
    verdict({ target: 13200000, earliestHire: m(2028, 2) }),
    "Short by $1,200,000. It is too late in this period for a new hire to help: the earliest a new hire can start is after Dec 2027."
  );
});

test("the verdict says when no number of hires is enough", () => {
  assert.equal(
    verdict({ target: 500, attainment: 0 }),
    "Short by $500. With these inputs a new hire books nothing in this period, so no number of hires closes the gap. Check the quota, the attainment, the ramp and the non-selling time."
  );
});

test("the currency changes the sign in the verdict and nothing else", () => {
  assert.equal(verdict({ target: 13200000 }, "GBP"), "Short by \u00a31,200,000. You need 1 more hire starting in Jan 2027.");
  assert.equal(verdict({ target: 13200000 }, "<script>"), "Short by $1,200,000. You need 1 more hire starting in Jan 2027.");
});

test("a huge number of hires is written out with commas", () => {
  const text = Report.verdict(Calc.calculate({ startMonth: JAN, quota: 12, attainment: 100, target: 1e12 }), "USD", F);
  assert.equal(text, "Short by $1,000,000,000,000. You need 83,333,333,334 more hires starting in Jan 2027 (83,333,333,333.33 before rounding up).");
});

test("hiresText shows the exact figure only when it was rounded", () => {
  assert.equal(Report.hiresText(3, 2.64, F), "3 (2.64 before rounding up)");
  assert.equal(Report.hiresText(3, 3, F), "3");
  assert.equal(Report.hiresText(1, 0.2, F), "1 (0.2 before rounding up)");
  assert.equal(Report.hiresText(null, null, F), "Needs more inputs");
});

test("the four cards for a short plan", () => {
  assert.deepEqual(Report.cards(plan({ target: 13500000 }), "USD", F), [
    { label: "Expected bookings", text: "$12,000,000" },
    { label: "Gap to target", text: "$1,500,000" },
    { label: "More hires needed", text: "2" },
    { label: "New hires start in", text: "Jan 2027" },
  ]);
});

test("the four cards for a plan over target, with no target, and when it is too late", () => {
  assert.deepEqual(Report.cards(plan({ target: 11000000 }), "USD", F).map((card) => card.label + ": " + card.text), [
    "Expected bookings: $12,000,000", "Over target by: $1,000,000", "More hires needed: 0", "New hires start in: Not needed",
  ]);
  assert.deepEqual(Report.cards(plan({}), "USD", F).map((card) => card.text), ["$12,000,000", "Type a target", "Type a target", "Type a target"]);
  assert.deepEqual(Report.cards(plan({ target: 13200000, earliestHire: m(2028, 2) }), "USD", F).map((card) => card.text), ["$12,000,000", "$1,200,000", "Too late", "Too late"]);
  assert.deepEqual(Report.cards(plan({ target: 5, quota: 0 }), "USD", F).map((card) => card.text), ["$0", "$5", "No number", "Too late"]);
});

test("the figures table for a short plan", () => {
  const rows = Report.measures(plan({ target: 13500000, attrition: 12, backfill: 1, ramp: [0, 50] }), "USD", F);
  const text = Object.fromEntries(rows.map((row) => [row.label, row.text]));
  assert.equal(text["Period"], "Jan 2027 to Dec 2027 (12 months)");
  assert.equal(text["Bookings target"], "$13,500,000");
  assert.equal(text["One fully ramped rep, in an average month"], "$100,000");
  assert.equal(text["Reps on the team, first month"], "10");
  assert.equal(text["New hires start in"], "Jan 2027");
  assert.equal(text["Last start month in which a new hire still adds bookings"], "Nov 2027");
  assert.match(text["More hires needed"], /^\d+ \(\d+\.\d+ before rounding up\)$/);
  assert.equal(rows.length, 14);
});

test("the figures table without a target, and over target", () => {
  const none = Report.measures(plan({}), "USD", F);
  assert.equal(none.length, 10);
  assert.equal(none[1].text, "Type a target");
  assert.equal(none[9].text, "None, leavers are not replaced");
  const over = Report.measures(plan({ target: 11000000 }), "USD", F);
  assert.deepEqual(over.slice(3, 4), [{ label: "Over target by", text: "$1,000,000", value: 1000000 }]);
  assert.deepEqual(over[over.length - 1], { label: "More hires needed", text: "0", value: 0 });
});

test("one row for each month, with reps shown to two places", () => {
  const rows = Report.monthRows(plan({ rampedReps: 2.5, attrition: 10, target: 9000000 }), "USD", F);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows[0].cells, ["Jan 2027", "2.5", "2.5", "$250,000", "$250,000", "$8,750,000"]);
  assert.deepEqual(rows[1].cells.slice(0, 3), ["Feb 2027", "2.48", "2.48"]);
  assert.equal(rows[0].iso, "2027-01");
  assert.deepEqual(rows[0].values, [2.5, 2.5, 250000, 250000, 8750000]);
});

test("with no target the target left column is empty", () => {
  const rows = Report.monthRows(plan({}), "USD", F);
  assert.equal(rows[0].cells[5], "");
  assert.equal(rows[0].values[4], "");
});

test("the chart has a bar for each month and one for the target", () => {
  const rows = Report.chartRows(plan({ target: 13200000 }), "USD", F);
  assert.equal(rows.length, 13);
  assert.deepEqual(rows[0], { label: "Jan 2027", value: 1000000, text: "$1,000,000", kind: "bar-month" });
  assert.deepEqual(rows[12], { label: "Target", value: 13200000, text: "$13,200,000", kind: "bar-target" });
  assert.equal(Report.chartRows(plan({}), "USD", F).length, 12);
});

test("the hiring note shows the division", () => {
  assert.equal(
    Report.hireNote(plan({ target: 13500000, ramp: [0, 50] }), "USD", F),
    "One new hire who starts in Jan 2027 adds $1,050,000 by the end of Dec 2027, after ramp, attrition and backfill. $1,500,000 / $1,050,000 = 1.43, rounded up to 2. A hire who starts after Nov 2027 adds nothing in this period."
  );
});

test("the hiring note for no target, on plan, too late and no bookings", () => {
  assert.equal(Report.hireNote(plan({}), "USD", F), "Type a bookings target to see how many more hires it takes.");
  assert.equal(Report.hireNote(plan({ target: 5 }), "USD", F), "The team and the hires already planned reach the target, so no more hires are needed.");
  assert.equal(
    Report.hireNote(plan({ target: 13200000, ramp: [0, 50], earliestHire: m(2027, 12) }), "USD", F),
    "It is too late in this period for a new hire to help. A hire who starts in Dec 2027 or later books nothing before the period ends. A hire who starts after Nov 2027 adds nothing in this period."
  );
  assert.match(Report.hireNote(plan({ target: 13200000, earliestHire: m(2028, 2) }), "USD", F), /The earliest month you typed for a new hire is after the period ends\./);
  assert.equal(Report.hireNote(plan({ target: 5, quota: 0 }), "USD", F), "With these inputs a new hire books nothing in this period, whenever the start. No number of hires closes the gap.");
});

test("the table by start month flags the month that is too late", () => {
  const rows = Report.startRows(plan({ target: 13200000, ramp: [0, 50] }), "USD", F);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows[0].cells, ["Jan 2027", "$1,050,000", "2 (1.14 before rounding up)"]);
  assert.deepEqual(rows[10].cells, ["Nov 2027", "$50,000", "24"]);
  assert.deepEqual(rows[11].cells, ["Dec 2027", "$0", "Too late, adds nothing"]);
  assert.deepEqual(rows[11].values, [0, "", ""]);
  assert.deepEqual(Report.startRows(plan({ target: 5 }), "USD", F), []);
});

test("the schedule groups hires that share a latest start month", () => {
  const result = plan({ target: 13200000, ramp: [0, 50] });
  assert.deepEqual(Report.scheduleRows(result, F), [
    { label: "Hire 1", text: "Jan 2027", iso: "2027-01", count: 1 },
    { label: "Hire 2", text: "Oct 2027", iso: "2027-10", count: 1 },
  ]);
  assert.match(Report.scheduleNote(result, F), /^Rounding up leaves some room, so not every hire has to start in Jan 2027\./);
  const many = plan({ target: 13200000 + 12000000 });
  assert.deepEqual(Report.scheduleRows(many, F).map((row) => row.label + ": " + row.text), ["Hires 1 to 11: Jan 2027"]);
  assert.equal(Report.scheduleNote(many, F), "Working backwards from the end of the period, no hire can start later than Jan 2027 and still close the gap with 11 hires.");
  assert.deepEqual(Report.scheduleRows(plan({ target: 5 }), F), []);
  assert.equal(Report.scheduleNote(plan({ target: 5 }), F), "");
});

test("the what-if table sets the plan as typed beside each what-if", () => {
  const result = plan({ target: 12000000, attrition: 0, whatIfAttainment: 90, whatIfAttrition: 12 });
  assert.deepEqual(Report.whatIfHeadings(result, F), ["As typed", "Attainment at 90%", "Attrition at 12% a year"]);
  const rows = Report.whatIfRows(result, "USD", F);
  assert.deepEqual(rows.map((row) => row.label), ["Attainment", "Annual attrition", "Expected bookings", "Gap to target", "More hires needed"]);
  assert.deepEqual(rows[0].cells, ["100%", "90%", "100%"]);
  assert.deepEqual(rows[1].cells, ["0%", "0%", "12%"]);
  assert.deepEqual(rows[2].cells, ["$12,000,000", "$10,800,000", "$11,340,000"]);
  assert.deepEqual(rows[3].cells, ["$0 (over by $0)", "$1,200,000", "$660,000"]);
  assert.deepEqual(rows[4].cells, ["0", "2 (1.11 before rounding up)", "1 (0.58 before rounding up)"]);
  assert.match(Report.whatIfNote(result), /your own what-ifs, not measured rates/);
});

test("the what-if table has only the columns that were asked for", () => {
  const one = plan({ target: 12000000, whatIfAttrition: 12 });
  assert.deepEqual(Report.whatIfHeadings(one, F), ["As typed", "Attrition at 12% a year"]);
  assert.equal(Report.whatIfRows(one, "USD", F)[0].cells.length, 2);
  assert.deepEqual(Report.whatIfRows(plan({ target: 12000000 }), "USD", F), []);
  assert.equal(Report.whatIfNote(plan({})), "");
  assert.deepEqual(Report.whatIfRows(plan({ whatIfAttainment: 50 }), "USD", F)[3].cells, ["Type a target", "Type a target"]);
});

test("the working shows each step of the arithmetic", () => {
  const result = Calc.calculate({
    startMonth: JAN, quota: 1200000, attainment: 90, nonSelling: 10, rampedReps: 4, ramp: [0, 50], team: [{ month: m(2026, 12), count: 2 }],
    attrition: 12, backfill: 0, target: 6000000,
  });
  const lines = Report.working(result, "USD", F);
  assert.equal(lines[0], "One fully ramped rep, in an average month: $1,200,000 / 12 x 90% x (1 - 10%) = $81,000.");
  assert.equal(lines[1], "Ramped-equivalent reps in Jan 2027: 4 ramped + 2 x 50% = 5.");
  assert.equal(lines[2], "Expected bookings in Jan 2027: 5 ramped-equivalent reps x $81,000 = $405,000.");
  assert.equal(lines[3], "Attrition: 12% a year / 12 = 1% of each group of reps leaves each month. Each seat is filled the month after, by a rep at the first ramp month.");
  assert.match(lines[4], /^The period: the months add up to \$[\d,]+\. \$6,000,000 - \$[\d,]+ = \$[\d,]+ short\.$/);
  assert.match(lines[5], /^More hires: one hire starting in Jan 2027 adds \$[\d,]+ by the end of the period\. \$[\d,]+ \/ \$[\d,]+ = [\d.]+(, rounded up to \d+)?\.$/);
  assert.equal(lines.length, 6);
});

test("the working leaves out what was not typed", () => {
  const lines = Report.working(plan({}), "USD", F);
  assert.deepEqual(lines, [
    "One fully ramped rep, in an average month: $1,200,000 / 12 x 100% = $100,000.",
    "Expected bookings in Jan 2027: 10 ramped-equivalent reps x $100,000 = $1,000,000.",
    "The period: the months add up to $12,000,000.",
  ]);
  const over = Report.working(plan({ target: 11000000, attrition: 6 }), "USD", F);
  assert.equal(over[2], "Attrition: 6% a year / 12 = 0.5% of each group of reps leaves each month. Leavers are not replaced.");
  assert.match(over[3], /over the target\.$/);
});

test("the working names the seasonality factor of the first month", () => {
  const lines = Report.working(plan({ season: [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }), "USD", F);
  assert.equal(lines[1], "Expected bookings in Jan 2027: 10 ramped-equivalent reps x $100,000 x 1.85 for seasonality = $1,846,154.");
});

test("rows after the period are named in a note", () => {
  assert.equal(Report.outsideNote(plan({}), F), "");
  assert.equal(Report.outsideNote(plan({ team: [{ month: m(2028, 1), count: 1 }] }), F), "Left out: 1 team row starts after the period ends.");
  assert.equal(
    Report.outsideNote(plan({ team: [{ month: m(2028, 1), count: 1 }], hires: [{ month: m(2028, 1), count: 1 }, { month: m(2028, 2), count: 1 }] }), F),
    "Left out: 1 team row starts after the period ends and 2 planned hire rows start after the period ends."
  );
});

for (const [value, expected] of [
  ["plain", "plain"], ["a|b", "a\\|b"], ["*bold*", "\\*bold\\*"], ["_it_", "\\_it\\_"], ["`code`", "\\`code\\`"], ["[x](y)", "\\[x\\](y)"], ["# head", "\\# head"],
  ["<img src=x>", "&lt;img src=x&gt;"], ["a & b", "a &amp; b"], ["back\\slash", "back\\\\slash"], ["line\nbreak", "line break"],
  ["http://bad.example", "http\\://bad.example"], ["HTTPS://bad.example", "HTTPS\\://bad.example"], ["www.bad.example", "www\\.bad.example"],
  ["mailto:a@b.example", "mailto\\:a@b.example"], ["~~gone~~", "\\~\\~gone\\~\\~"], [null, ""], [undefined, ""], [5, "5"],
]) {
  test(`Markdown escaping of ${JSON.stringify(value)}`, () => {
    assert.equal(Report.escapeMarkdown(value), expected);
  });
}

test("Markdown escaping cuts long text without splitting a character", () => {
  assert.equal(Report.escapeMarkdown("abcdefghij", 4), "abcd...");
  assert.equal(Report.escapeMarkdown("ab\ud83d\ude00cd", 3), "ab...");
  assert.equal(Report.escapeMarkdown("x".repeat(400)).length, 303);
});

test("the Markdown summary before the basics are typed is the verdict and the disclaimer", () => {
  const text = Report.buildSummary(Calc.calculate({}), "USD", F);
  assert.match(text, /^## Sales Capacity Planner\n\n\*\*Type the first month/);
  assert.ok(text.includes(Report.DISCLAIMER));
  assert.doesNotMatch(text, /\| Measure/);
});

test("the Markdown summary has every section, and no cell is cut short", () => {
  const result = plan({ target: 13500000, ramp: [0, 50], attrition: 12, backfill: 1, whatIfAttainment: 90, whatIfAttrition: 24 });
  const text = Report.buildSummary(result, "USD", F);
  for (const heading of ["## Sales Capacity Planner", "### Capacity by month", "### More hires", "### What-if", "### The working"]) assert.ok(text.includes(heading), heading);
  assert.ok(text.includes("**" + Report.verdict(result, "USD", F) + "**"));
  assert.ok(text.includes("| Jan 2027 | 10 | 10 | $1,000,000 | $1,000,000 | $12,500,000 |"));
  assert.ok(text.includes("| Measure | As typed | Attainment at 90% | Attrition at 24% a year |"));
  assert.ok(text.includes("| --- | --- | --- | --- |\n| Attainment | 100% | 90% | 100% |"));
  assert.ok(text.includes("| If every new hire starts in | One hire adds | Hires needed |"));
  assert.ok(text.includes("| Hire | Latest start month |"));
  assert.doesNotMatch(text, /\.\.\./);
  assert.doesNotMatch(text, /NaN|undefined|Infinity|null/);
  // Every table row has the same number of cells as its heading.
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    if (/^\| --- /.test(line)) {
      const width = line.split("|").length;
      assert.equal(lines[i - 1].split("|").length, width);
      for (let j = i + 1; j < lines.length && lines[j].startsWith("|"); j++) assert.equal(lines[j].replace(/\\\|/g, "").split("|").length, width, lines[j]);
    }
  });
});

test("the Markdown summary for a plan on target has no hiring tables", () => {
  const text = Report.buildSummary(plan({ target: 5 }), "USD", F);
  assert.ok(text.includes("The team and the hires already planned reach the target"));
  assert.doesNotMatch(text, /If every new hire starts in|Latest start month|### What-if/);
});

test("the CSV rows before the basics are typed are the heading, the verdict and the currency", () => {
  const rows = Report.buildCsvRows(Calc.calculate({}), "EUR", F);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[2].slice(0, 3), ["Summary", "Currency", "EUR"]);
});

test("every CSV row has eleven cells and numbers stay numbers", () => {
  const result = plan({ target: 18000000, ramp: [0, 50], attrition: 12, backfill: 1, whatIfAttainment: 90, team: [{ month: m(2026, 12), count: 1.5 }], hires: [{ month: m(2027, 3), count: 2 }] });
  const rows = Report.buildCsvRows(result, "USD", F);
  assert.deepEqual(rows[0], Report.CSV_HEADERS);
  assert.equal(Report.CSV_HEADERS.length, 11);
  rows.forEach((row) => assert.equal(row.length, 11, row.join("|")));
  const month = rows.find((row) => row[0] === "Month" && row[1] === "2027-01");
  assert.deepEqual(month.slice(2, 8).map((cell) => typeof cell), ["string", "number", "number", "number", "number", "number"]);
  assert.ok(rows.some((row) => row[0] === "Typed" && row[1] === "Team, reps who started in 2026-12" && row[2] === 1.5));
  assert.ok(rows.some((row) => row[0] === "Typed" && row[1] === "Planned hires who start in 2027-03" && row[2] === 2));
  assert.ok(rows.some((row) => row[0] === "Typed" && row[1] === "Ramp, % by month on the team" && row[2] === "0 50"));
  assert.ok(rows.some((row) => row[0] === "What-if: Attainment at 90%" && row[1] === "Expected bookings" && typeof row[2] === "number"));
  assert.ok(rows.some((row) => row[0] === "New hire by start month" && row[1] === "2027-12" && row[8] === 0 && row[9] === ""));
  assert.ok(rows.some((row) => row[0] === "Latest start month"));
  assert.ok(rows.some((row) => row[0] === "Working" && row[1] === "Step 1"));
  rows.forEach((row) => row.forEach((cell) => assert.doesNotMatch(String(cell), /NaN|undefined|Infinity|null/)));
});

test("the written CSV has no cell that starts with a formula character", () => {
  for (const extra of [{}, { target: 5 }, { target: 13500000, ramp: [0, 50], whatIfAttainment: 90, whatIfAttrition: 3 }, { target: 5, quota: 0 }]) {
    const text = Csv.serialize(Report.buildCsvRows(plan(extra), "USD", F));
    text.split("\r\n").forEach((line) => assert.doesNotMatch(line, /(^|,)"?[=+@\t-]/, line));
  }
});

test("the CSV says what blank optional fields were taken to mean", () => {
  const rows = Report.buildCsvRows(plan({}), "USD", F);
  const typed = Object.fromEntries(rows.filter((row) => row[0] === "Typed").map((row) => [row[1], row[2]]));
  assert.equal(typed["Ramp, % by month on the team"], "None, fully ramped from the first month");
  assert.equal(typed["Months to backfill"], "Leavers are not replaced");
  assert.equal(typed["Seasonality weights, Jan to Dec"], "None, every month the same");
  assert.equal(typed["Annual attrition %"], 0);
  assert.equal(typed["Earliest month a new hire can start"], "2027-01");
  assert.equal(typed["Months in the period"], 12);
});

test("an unknown currency is written to the CSV as USD", () => {
  assert.equal(Report.buildCsvRows(plan({}), "__proto__", F)[2][2], "USD");
});

test("a gap that would print as zero reads as on plan, never as short by nothing", () => {
  const tiny = { startMonth: JAN, months: 1, quota: 1200, attainment: 100, rampedReps: 1 };
  const result = Calc.calculate(Object.assign({}, tiny, { target: 100.3 }));
  assert.equal(Report.verdict(result, "USD", F), "On plan. Expected bookings of $100 meet the target. No more hires are needed.");
  assert.equal(Report.cards(result, "USD", F)[2].text, "0");
  assert.doesNotMatch(Report.buildSummary(result, "USD", F), /Short by \$0|0 before rounding up/);
  const half = Calc.calculate(Object.assign({}, tiny, { target: 100.5 }));
  assert.match(Report.verdict(half, "USD", F), /^Short by \$1\. You need 1 more hire starting in Jan 2027/);
});
