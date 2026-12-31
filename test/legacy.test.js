// Links made before the plan month, booked so far and the sales cycle lag
// existed must open to exactly what they opened to then. The figures below
// were recorded from the code as it was before those three fields were added.
const test = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../capacity.js");
const Share = require("../share.js");
const Report = require("../report.js");
const Csv = require("../csv.js");
const F = require("../format.js");
const Sample = require("../sample.js");

// Recorded before the change.
const EXAMPLE_LENGTH = 9233;
const EXAMPLE_HASH = 610336575;
const OLD_SHORT = 203;
const OLD_LINKS_HASH = 2469210311;
const OLD_LENGTH = 3139254;
const OLD_OUTPUTS_HASH = 2393573371;
const OLD_LINKS = [
  ["v=1&st=2027-01&q=1200000&a=100&rr=10&t=13500000", "Short by $1,500,000. You need 2 more hires starting in Jan 2027 (1.25 before rounding up)."],
  ["v=1&st=2028-04&q=600000&a=50&rr=4&t=100000", "On plan. Expected bookings of $1,200,000 are $1,100,000 over the target. No more hires are needed."],
  [
    "v=1&cur=USD&st=2027-01&eh=2027-03&n=12&t=6800000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&rp=0_25_50_75_100&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1",
    "Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up).",
  ],
];

// A small seeded generator, so every run makes the same cases.
function seeded(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// FNV-1a over the characters of a text, carried on from an earlier value.
function hash(text, from) {
  let value = from === undefined ? 0x811c9dc5 : from;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value >>> 0;
}

// A plan with only the fields a link could hold before the change.
function oldPlan(random) {
  const pick = (low, high) => low + Math.floor(random() * (high - low + 1));
  const maybe = (chance, make) => (random() < chance ? make() : null);
  const startMonth = pick(2020, 2030) * 12 + pick(0, 11);
  const months = maybe(0.85, () => pick(1, 36));
  const length = months === null ? 12 : months;
  const quota = pick(10, 2000) * 1000;
  const rampedReps = random() < 0.2 ? Math.round(random() * 3000) / 100 : pick(0, 30);
  const ramp = [];
  const steps = pick(0, 8);
  for (let i = 0; i < steps; i++) ramp.push(Math.min(100, Math.round((100 * i) / steps + random() * 20)));
  const rows = (before) => {
    const list = [];
    const count = pick(0, 3);
    for (let i = 0; i < count; i++) list.push({ month: startMonth + (before ? -pick(1, 12) : pick(0, length + 2)), count: random() < 0.2 ? pick(1, 40) / 4 : pick(1, 6) });
    return list;
  };
  return {
    currency: ["USD", "EUR", "GBP", "CAD", "AUD"][pick(0, 4)],
    startMonth,
    months,
    target: maybe(0.9, () => Math.round((quota / 12) * length * (rampedReps + 1) * (0.3 + random() * 1.7))),
    quota,
    attainment: Math.round(random() * 15000) / 100,
    ramp,
    rampedReps,
    team: rows(true),
    hires: rows(false),
    attrition: maybe(0.6, () => Math.round(random() * 600) / 10),
    backfill: maybe(0.5, () => pick(0, 6)),
    season: maybe(0.4, () => Array.from({ length: 12 }, () => Math.round((0.2 + random() * 1.8) * 10) / 10)),
    nonSelling: maybe(0.4, () => pick(0, 30)),
    earliestHire: maybe(0.5, () => startMonth + pick(0, length)),
    whatIfAttainment: maybe(0.3, () => pick(0, 150)),
    whatIfAttrition: maybe(0.3, () => pick(0, 80)),
  };
}

// Everything a person sees for a link: the short answer, the summary and the download.
function shown(link) {
  const values = Share.decode(link);
  assert.notEqual(values, null, link);
  const result = Calc.calculate(values);
  const currency = values.currency === null ? "USD" : values.currency;
  return Report.verdict(result, currency, F) + "\n" + Report.buildSummary(result, currency, F) + "\n" + Csv.serialize(Report.buildCsvRows(result, currency, F));
}

const EXAMPLE_LINK =
  "v=1&cur=USD&st=2027-01&eh=2027-03&n=12&t=6800000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1";

test("the example's old link still gives the same summary and the same download, character for character", () => {
  const text = shown(EXAMPLE_LINK);
  assert.equal(text.length, EXAMPLE_LENGTH);
  assert.equal(hash(text), EXAMPLE_HASH);
  assert.equal(Share.encode(Sample.EXAMPLE), EXAMPLE_LINK);
});

test("400 old links, made from a fixed seed, are written the same and open to the same figures as before", () => {
  const random = seeded(20261230);
  let links = 0x811c9dc5;
  let outputs = 0x811c9dc5;
  let length = 0;
  let short = 0;
  for (let i = 0; i < 400; i++) {
    const link = Share.encode(oldPlan(random));
    links = hash(link, links);
    const text = shown(link);
    outputs = hash(text, outputs);
    length += text.length;
    if (/^Short by /.test(text)) short += 1;
  }
  // The cases are a real mix of short plans and plans on target.
  assert.equal(short, OLD_SHORT);
  assert.equal(links, OLD_LINKS_HASH);
  assert.equal(length, OLD_LENGTH);
  assert.equal(outputs, OLD_OUTPUTS_HASH);
});

OLD_LINKS.forEach(([link, verdict], index) => {
  test(`old link ${index + 1} still gives the answer it gave, with none of the new fields turned on`, () => {
    const values = Share.decode("#" + link);
    const result = Calc.calculate(values);
    assert.equal(Report.verdict(result, "USD", F), verdict);
    // A link with none of the new fields turns none of them on.
    assert.equal(values.booked, null);
    assert.equal(values.planMonth, null);
    assert.equal(values.lag, null);
    assert.equal(result.planning.state, "off");
    assert.equal(result.lag, 0);
    assert.equal(result.after, 0);
    assert.equal(result.firstMonth, values.startMonth);
  });
});

// Links made before teams, the cost of a rep, dated departures and empty
// seats existed. These could already hold a planning month, a booked so far
// total and a lag. The figures below were recorded from the code as it was
// before those four additions.
const MID_LINK =
  "v=1&cur=USD&st=2027-01&eh=2027-05&pm=2027-04&n=12&t=6800000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&bk=1050000&lg=2&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1";
const MID_LENGTH = 11409;
const MID_HASH = 457237005;
const LATER = { short: 245, planning: 203, lag: 306, links: 102989360, length: 3461359, outputs: 3581573997 };

// A plan with every field a link could hold before teams, cost, departures and seats.
function laterPlan(random) {
  const pick = (low, high) => low + Math.floor(random() * (high - low + 1));
  const maybe = (chance, make) => (random() < chance ? make() : null);
  const startMonth = pick(2020, 2030) * 12 + pick(0, 11);
  const months = maybe(0.85, () => pick(1, 36));
  const length = months === null ? 12 : months;
  const quota = pick(10, 2000) * 1000;
  const rampedReps = random() < 0.2 ? Math.round(random() * 3000) / 100 : pick(0, 30);
  const ramp = [];
  const steps = pick(0, 8);
  for (let i = 0; i < steps; i++) ramp.push(Math.min(100, Math.round((100 * i) / steps + random() * 20)));
  const rows = (before) => {
    const list = [];
    const count = pick(0, 3);
    for (let i = 0; i < count; i++) list.push({ month: startMonth + (before ? -pick(1, 12) : pick(0, length + 2)), count: random() < 0.2 ? pick(1, 40) / 4 : pick(1, 6) });
    return list;
  };
  return {
    currency: ["USD", "EUR", "GBP", "CAD", "AUD"][pick(0, 4)],
    startMonth,
    months,
    target: maybe(0.9, () => Math.round((quota / 12) * length * (rampedReps + 1) * (0.3 + random() * 1.7))),
    quota,
    attainment: Math.round(random() * 15000) / 100,
    ramp,
    rampedReps,
    team: rows(true),
    hires: rows(false),
    attrition: maybe(0.6, () => Math.round(random() * 600) / 10),
    backfill: maybe(0.5, () => pick(0, 6)),
    season: maybe(0.4, () => Array.from({ length: 12 }, () => Math.round((0.2 + random() * 1.8) * 10) / 10)),
    nonSelling: maybe(0.4, () => pick(0, 30)),
    earliestHire: maybe(0.5, () => startMonth + pick(0, length)),
    whatIfAttainment: maybe(0.3, () => pick(0, 150)),
    whatIfAttrition: maybe(0.3, () => pick(0, 80)),
    planMonth: maybe(0.7, () => startMonth + pick(-1, length + 1)),
    booked: maybe(0.6, () => Math.round(random() * (quota / 12) * length * (rampedReps + 1) * 0.5)),
    lag: maybe(0.75, () => (random() < 0.15 ? pick(0, 36) : pick(0, 6))),
  };
}

test("the mid-period example's link, made before teams and cost, still gives the same summary and download, character for character", () => {
  const text = shown(MID_LINK);
  assert.equal(text.length, MID_LENGTH);
  assert.equal(hash(text), MID_HASH);
  assert.equal(Share.encode(Sample.MID_PERIOD), MID_LINK);
});

test("400 links with a planning month, booked so far and a lag, made from a fixed seed, are written the same and open to the same figures as before", () => {
  const random = seeded(20261231);
  const seen = { short: 0, planning: 0, lag: 0, links: 0x811c9dc5, length: 0, outputs: 0x811c9dc5 };
  for (let i = 0; i < 400; i++) {
    const link = Share.encode(laterPlan(random));
    seen.links = hash(link, seen.links);
    const text = shown(link);
    seen.outputs = hash(text, seen.outputs);
    seen.length += text.length;
    if (/^Short by /.test(text)) seen.short += 1;
    if (/Planning from/.test(text)) seen.planning += 1;
    if (/Sales cycle lag/.test(text)) seen.lag += 1;
  }
  assert.deepEqual(seen, LATER);
});

OLD_LINKS.concat([[MID_LINK, "Short by $1,247,571, counting $1,050,000 booked before Apr 2027. You need 6 more hires starting in May 2027 (5.94 before rounding up)."]]).forEach(([link, verdict], index) => {
  test(`link ${index + 1} made before teams, cost, departures and seats turns none of them on`, () => {
    const values = Share.decode("#" + link);
    ["cost", "teamTarget", "departures", "seats", "extra"].forEach((key) => assert.equal(values[key], null, key));
    const result = Calc.calculate(values);
    assert.equal(Report.verdict(result, "USD", F), verdict);
    assert.equal(result.teams, null);
    assert.deepEqual(result.options, []);
    assert.equal(result.cost, null);
    assert.deepEqual(result.dated, { gone: 0, capped: 0, early: 0, late: 0, filled: 0, seatsEarly: 0, seatsLate: 0, stillEmpty: 0 });
    // And the link is written back out as it came in, apart from the order the keys are written in.
    assert.deepEqual(Share.encode(values).split("&").sort(), link.split("&").sort());
  });
});
