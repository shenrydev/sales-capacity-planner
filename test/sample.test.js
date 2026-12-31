// The example behind "Load an example": its shape, and the figures the docs give for it.
const test = require("node:test");
const assert = require("node:assert/strict");
const Sample = require("../sample.js");
const Calc = require("../capacity.js");
const Report = require("../report.js");
const F = require("../format.js");

const m = (year, month) => year * 12 + month - 1;
const result = Calc.calculate(Sample.EXAMPLE);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `got ${actual}, expected ${expected}`);

test("the example is a twelve month plan for 2027 in US dollars", () => {
  assert.equal(Sample.EXAMPLE.currency, "USD");
  assert.equal(Sample.EXAMPLE.startMonth, m(2027, 1));
  assert.equal(Sample.EXAMPLE.months, 12);
  assert.equal(Sample.EXAMPLE.target, 6800000);
  assert.deepEqual(Sample.EXAMPLE.ramp, [0, 25, 50, 75, 100]);
});

test("every value in the example is one the math accepts as typed", () => {
  const cleaned = Calc.clean(Sample.EXAMPLE);
  // The example leaves the plan month, booked so far and the lag blank.
  // It also has no cost, no dated departures, no empty seats and one team: a list that is not typed is empty.
  const lists = ["departures", "seats", "extra"];
  Object.keys(cleaned).forEach((key) => assert.deepEqual(cleaned[key], Sample.EXAMPLE[key] === undefined ? (lists.includes(key) ? [] : null) : Sample.EXAMPLE[key], key));
  ["booked", "planMonth", "lag", "cost", "teamTarget"].forEach((key) => assert.equal(cleaned[key], null, key));
});

test("the example's seasonality weights are twelve and average 1", () => {
  assert.equal(Sample.EXAMPLE.season.length, 12);
  near(Sample.EXAMPLE.season.reduce((sum, weight) => sum + weight, 0), 12);
});

test("one ramped rep in the example books 55,200 in an average month", () => {
  // 900,000 / 12 x 80% x (1 - 8%) = 75,000 x 0.8 x 0.92.
  near(result.repMonth, 55200);
});

test("the example's first month, by hand", () => {
  // 5 ramped, 2 who started in November at 50%, 1 who started in December at 25%.
  near(result.months[0].ramped, 5 + 2 * 0.5 + 1 * 0.25);
  assert.equal(result.months[0].reps, 8);
  // 6.25 x 55,200 x 0.8 for January.
  near(result.months[0].bookings, 276000);
});

test("the example's second month, by hand", () => {
  // 1.25% of the 8 leaves at the end of January, and a planned hire starts.
  // Reps: 8 x 0.9875 + 1 = 8.9.
  near(result.months[1].reps, 8.9);
  // Ramped: (5 + 2 x 0.75 + 1 x 0.5) x 0.9875 + 1 x 0 = 6.9125.
  near(result.months[1].ramped, 6.9125);
  // 6.9125 x 55,200 x 0.9 for February.
  near(result.months[1].bookings, 343413);
});

test("the example's third month has no backfill yet", () => {
  // Leavers from the end of January are replaced two months on, in April.
  assert.equal(result.months[2].refills, 0);
  near(result.months[3].refills, 0.1);
  // March: 8 x 0.975 + 1 x 0.9875 = 8.7875 reps.
  near(result.months[2].reps, 8.7875);
});

test("the example is short and takes three more hires from March", () => {
  near(result.total, 5732718.86);
  near(result.gap, 1067281.14);
  assert.equal(result.hire.needed, 3);
  assert.equal(Math.round(result.hire.exact * 100) / 100, 2.64);
  assert.equal(result.hire.best, 2);
  near(result.hire.value, 404897.72);
  assert.equal(result.hire.lastUseful, 10);
});

test("the example's third hire can start as late as May", () => {
  assert.deepEqual(result.hire.schedule.map((group) => [group.offset, group.count]), [[2, 2], [4, 1]]);
  let added = 0;
  result.hire.schedule.forEach((group) => (added += group.count * group.value));
  assert.ok(added >= result.gap);
});

test("the example's verdict", () => {
  assert.equal(Report.verdict(result, "USD", F), "Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up).");
});

test("the example's what-ifs", () => {
  near(result.whatIf.attainment.total, 5016129);
  assert.equal(result.whatIf.attainment.needed, 6);
  near(result.whatIf.attrition.total, 5536733.87);
  assert.equal(result.whatIf.attrition.needed, 4);
});

test("the example names no real company and no person", () => {
  assert.deepEqual(Object.keys(Sample), ["EXAMPLE", "MID_PERIOD", "TEAMS"]);
  [Sample.EXAMPLE, Sample.MID_PERIOD, Sample.TEAMS].forEach((example) => {
    Object.keys(example).forEach((key) => {
      if (key !== "currency") assert.notEqual(typeof example[key], "string", key);
    });
  });
  // The teams are numbered, never named: no text anywhere in a team.
  assert.doesNotMatch(JSON.stringify(Sample.TEAMS.extra), /"[^"]*":\s*"/);
});
