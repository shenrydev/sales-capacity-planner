// The share link: what it holds, that it survives a round trip, and that
// anything malformed or hostile is refused whole.
const test = require("node:test");
const assert = require("node:assert/strict");
const Share = require("../share.js");
const Sample = require("../sample.js");

const m = (year, month) => year * 12 + month - 1;
const EXAMPLE_LINK =
  "v=1&cur=USD&st=2027-01&eh=2027-03&n=12&t=6800000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1";
const BLANK = {
  currency: null, ramp: null, season: null, months: null, target: null, quota: null, attainment: null, rampedReps: null, attrition: null, backfill: null,
  nonSelling: null, whatIfAttainment: null, whatIfAttrition: null, startMonth: null, earliestHire: null, team: null, hires: null,
  booked: null, planMonth: null, lag: null, cost: null, teamTarget: null, departures: null, seats: null, extra: null,
};

test("the example becomes one fixed link", () => {
  assert.equal(Share.encode(Sample.EXAMPLE), EXAMPLE_LINK);
});

test("the example survives the trip through a link", () => {
  // A link made before the plan month, booked so far and the lag existed leaves all three blank.
  assert.deepEqual(Share.decode(EXAMPLE_LINK), Object.assign({}, BLANK, Sample.EXAMPLE));
  assert.deepEqual(Share.decode("#" + EXAMPLE_LINK), Object.assign({}, BLANK, Sample.EXAMPLE));
});

test("nothing typed makes a link with only the version, which does not open", () => {
  assert.equal(Share.encode({}), "v=1");
  assert.equal(Share.encode(null), "v=1");
  assert.equal(Share.decode("v=1"), null);
});

test("a link with one value gives that value and blanks for the rest", () => {
  assert.deepEqual(Share.decode("#v=1&t=500"), Object.assign({}, BLANK, { target: 500 }));
  assert.deepEqual(Share.decode("#v=1&st=2026-11"), Object.assign({}, BLANK, { startMonth: m(2026, 11) }));
  assert.deepEqual(Share.decode("#v=1&rp=50"), Object.assign({}, BLANK, { ramp: [50] }));
});

test("values that are missing or not valid are left out of the link", () => {
  assert.equal(Share.encode({ target: -5, quota: NaN, attainment: Infinity, months: 2.5, backfill: 37, currency: "XYZ", startMonth: 5, rampedReps: "4" }), "v=1");
  assert.equal(Share.encode({ target: 1e12 + 1, attainment: 1001, attrition: 101, months: 0, startMonth: 2027.5 * 12 + 0.5 }), "v=1");
});

test("a ramp or seasonality list with one bad number is left out whole", () => {
  assert.equal(Share.encode({ ramp: [0, 50, 101] }), "v=1");
  assert.equal(Share.encode({ ramp: [] }), "v=1");
  assert.equal(Share.encode({ season: [1, 1, 1] }), "v=1");
  assert.equal(Share.encode({ season: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1] }), "v=1");
});

test("a row with a bad month or count is left out and the others are kept", () => {
  const team = [{ month: m(2026, 11), count: 2 }, { month: 5, count: 1 }, { month: m(2026, 12), count: 0 }, null, { month: m(2026, 12), count: 1.5 }];
  assert.equal(Share.encode({ team }), "v=1&tm=2026-11x2_2026-12x1.5");
});

test("numbers are written with at most four decimal places and no exponent", () => {
  assert.equal(Share.encode({ target: 1234.56789 }), "v=1&t=1234.5679");
  assert.equal(Share.encode({ target: 1e12 }), "v=1&t=1000000000000");
  assert.equal(Share.encode({ quota: 0.00001 }), "v=1&q=0");
  assert.equal(Share.encode({ rampedReps: 2.5 }), "v=1&rr=2.5");
});

test("a period that crosses a year end and rows before it survive the trip", () => {
  const values = { startMonth: m(2026, 11), months: 6, team: [{ month: m(2026, 8), count: 3 }], hires: [{ month: m(2027, 4), count: 2 }] };
  const link = Share.encode(values);
  assert.equal(link, "v=1&st=2026-11&n=6&tm=2026-08x3&hi=2027-04x2");
  assert.deepEqual(Share.decode(link), Object.assign({}, BLANK, values));
});

test("zero, attainment over 100 and a backfill of zero survive the trip", () => {
  const values = { attainment: 140, attrition: 0, backfill: 0, target: 0, whatIfAttrition: 100 };
  assert.deepEqual(Share.decode(Share.encode(values)), Object.assign({}, BLANK, values));
});

test("the largest plan the page accepts still fits in a link", () => {
  const rows = [];
  for (let i = 0; i < 30; i++) rows.push({ month: m(2099, 12), count: 99999.99 });
  const ramp = [];
  for (let i = 0; i < 36; i++) ramp.push(99.9999);
  const season = [];
  for (let i = 0; i < 12; i++) season.push(999999.9999);
  const values = {
    currency: "USD", startMonth: m(2099, 12), earliestHire: m(2099, 12), months: 36, target: 999999999999.9999, quota: 999999999999.9999, attainment: 999.9999,
    rampedReps: 99999.9999, attrition: 99.9999, backfill: 36, nonSelling: 99.9999, whatIfAttainment: 999.9999, whatIfAttrition: 99.9999, ramp, season, team: rows, hires: rows,
  };
  const link = Share.encode(values);
  assert.ok(link.length + 1 <= Share.MAX_LENGTH, String(link.length));
  const back = Share.decode("#" + link);
  assert.equal(back.team.length, 30);
  assert.equal(back.ramp.length, 36);
  assert.equal(back.season.length, 12);
});

test("more than 30 rows are cut to 30 when the link is written", () => {
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push({ month: m(2027, 1), count: 1 });
  assert.equal(Share.decode(Share.encode({ hires: rows })).hires.length, 30);
});

test("only five currencies are accepted", () => {
  assert.deepEqual(Share.CURRENCIES, ["USD", "EUR", "GBP", "CAD", "AUD"]);
  for (const code of Share.CURRENCIES) assert.equal(Share.decode("v=1&cur=" + code).currency, code);
});

for (const [name, fragment] of [
  ["nothing", ""],
  ["only a hash", "#"],
  ["no version", "#t=500"],
  ["another version", "#v=2&t=500"],
  ["the version twice", "#v=1&v=1&t=5"],
  ["a script tag", "#<script>alert(1)</script>"],
  ["a script tag as a value", "#v=1&t=<script>alert(1)</script>"],
  ["an image with a handler", "#v=1&cur=<img src=x onerror=alert(1)>"],
  ["a javascript address", "#javascript:alert(1)"],
  ["a data address", "#data:text/html,<script>alert(1)</script>"],
  ["a prototype key", "#v=1&__proto__=1"],
  ["a constructor key", "#v=1&constructor=1"],
  ["an unknown key", "#v=1&t=5&zz=1"],
  ["a key twice", "#v=1&t=5&t=6"],
  ["a list key twice", "#v=1&rp=0_50&rp=100"],
  ["a key with no value", "#v=1&t="],
  ["a value with no key", "#v=1&=5"],
  ["a pair with no equals sign", "#v=1&t"],
  ["an empty pair", "#v=1&&t=5"],
  ["a negative number", "#v=1&t=-5"],
  ["a number with an exponent", "#v=1&t=1e9"],
  ["a number with five decimal places", "#v=1&t=1.23456"],
  ["a number with fourteen digits", "#v=1&t=12345678901234"],
  ["a number over its cap", "#v=1&t=1000000000001"],
  ["attainment over 1000", "#v=1&a=1001"],
  ["attrition over 100", "#v=1&at=101"],
  ["a what-if attrition over 100", "#v=1&wt=250"],
  ["months of zero", "#v=1&n=0"],
  ["months over 36", "#v=1&n=37"],
  ["months that are not whole", "#v=1&n=6.5"],
  ["a backfill that is not whole", "#v=1&bf=1.5"],
  ["a backfill over 36", "#v=1&bf=40"],
  ["a hex number", "#v=1&t=0x10"],
  ["an unknown currency", "#v=1&cur=XYZ"],
  ["a currency in small letters", "#v=1&cur=usd"],
  ["a month of 13", "#v=1&st=2027-13"],
  ["a month of 00", "#v=1&st=2027-00"],
  ["a month with one digit", "#v=1&st=2027-3"],
  ["a year before 1990", "#v=1&st=1989-12"],
  ["a year after 2100", "#v=1&st=2101-01"],
  ["a full date as a month", "#v=1&eh=2027-03-15"],
  ["a ramp over 100", "#v=1&rp=0_50_101"],
  ["a ramp of 37 numbers", "#v=1&rp=" + Array(37).fill("1").join("_")],
  ["a ramp with an empty item", "#v=1&rp=0__50"],
  ["a ramp with a word", "#v=1&rp=0_abc"],
  ["eleven seasonality weights", "#v=1&se=" + Array(11).fill("1").join("_")],
  ["thirteen seasonality weights", "#v=1&se=" + Array(13).fill("1").join("_")],
  ["a seasonality weight over its cap", "#v=1&se=" + Array(11).fill("1").join("_") + "_1000001"],
  ["a team row with no count", "#v=1&tm=2026-11"],
  ["a team row with no month", "#v=1&tm=x2"],
  ["a team row with a count of zero", "#v=1&tm=2026-11x0"],
  ["a team row with a count over its cap", "#v=1&tm=2026-11x100001"],
  ["a team row with a bad month", "#v=1&tm=2026-13x2"],
  ["a team row with a word for a count", "#v=1&hi=2027-02xmany"],
  ["31 hire rows", "#v=1&hi=" + Array(31).fill("2027-02x1").join("_")],
  ["a space", "#v=1&t=5 0"],
  ["a percent escape", "#v=1&t=%35"],
  ["a plus sign", "#v=1&t=+5"],
  ["a comma", "#v=1&rp=0,50"],
  ["a line break", "#v=1&t=5\n&q=6"],
  ["a zero byte", "#v=1&t=5\u0000"],
  ["letters that are not Latin", "#v=1&t=\u0665"],
  ["a megabyte of digits", "#v=1&t=" + "1".repeat(1000000)],
  ["a link one character too long", "#v=1&t=5&rp=" + "0_".repeat(994) + "0"],
  ["an ordinary anchor", "#results"],
]) {
  test(`a link with ${name} is refused whole`, () => {
    assert.equal(Share.decode(fragment), null);
  });
}

test("what is not text is refused", () => {
  for (const value of [null, undefined, 5, {}, [], true]) assert.equal(Share.decode(value), null);
});

test("a refused link leaves nothing behind on shared objects", () => {
  Share.decode("#v=1&__proto__=1&constructor=2");
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.t, undefined);
});

test("every decoded value is a number, a list of numbers, rows of numbers or a listed code", () => {
  const values = Share.decode(EXAMPLE_LINK);
  Object.keys(values).forEach((key) => {
    const value = values[key];
    if (key === "currency") assert.ok(Share.CURRENCIES.includes(value));
    else if (key === "ramp" || key === "season") value.forEach((item) => assert.equal(typeof item, "number"));
    else if (key === "team" || key === "hires")
      value.forEach((row) => {
        assert.deepEqual(Object.keys(row), ["month", "count"]);
        assert.equal(typeof row.month, "number");
        assert.equal(typeof row.count, "number");
      });
    // The three fields added later are blank in a link made before them.
    else if (["booked", "planMonth", "lag", "cost", "teamTarget", "departures", "seats", "extra"].includes(key)) assert.equal(value, null, key);
    else assert.equal(typeof value, "number", key);
  });
  const later = Share.decode("v=1&bk=1050000&pm=2027-04&lg=2");
  ["booked", "planMonth", "lag"].forEach((key) => assert.equal(typeof later[key], "number", key));
});

test("the link uses only letters, digits and five marks", () => {
  assert.match(EXAMPLE_LINK, /^[a-zA-Z0-9=&._\-]+$/);
});

test("a row whose count rounds to zero is left out, so the link it is in still opens", () => {
  const team = [{ month: m(2027, 1), count: 0.00001 }, { month: m(2027, 2), count: 3 }];
  const link = Share.encode({ target: 500, team });
  assert.equal(link, "v=1&t=500&tm=2027-02x3");
  assert.deepEqual(Share.decode(link).team, [{ month: m(2027, 2), count: 3 }]);
  // On its own the row leaves no list at all.
  assert.equal(Share.encode({ target: 500, hires: [{ month: m(2027, 1), count: 0.00004 }] }), "v=1&t=500");
  // The smallest count the link can hold is kept.
  assert.equal(Share.encode({ team: [{ month: m(2027, 1), count: 0.00005 }] }), "v=1&tm=2027-01x0.0001");
});

test("whatever counts are typed, a link that was written always opens", () => {
  for (const count of [0.00001, 0.00004, 0.00005, 0.0001, 0.5, 1, 99999.99996, 100000]) {
    const link = Share.encode({ quota: 5, team: [{ month: m(2027, 1), count }], hires: [{ month: m(2027, 3), count }] });
    assert.notEqual(Share.decode(link), null, link);
  }
});
