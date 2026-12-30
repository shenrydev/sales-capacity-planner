// The example behind "Load an example". Every number here is made up. None of
// them is a benchmark or a standard: they are there to show the shape of the
// answer, and to be replaced with your own.
(function (root) {
  "use strict";

  function month(year, number) {
    return year * 12 + (number - 1);
  }

  var EXAMPLE = {
    currency: "USD",
    startMonth: month(2027, 1),
    months: 12,
    target: 6800000,
    quota: 900000,
    attainment: 80,
    ramp: [0, 25, 50, 75, 100],
    rampedReps: 5,
    team: [
      { month: month(2026, 11), count: 2 },
      { month: month(2026, 12), count: 1 },
    ],
    hires: [
      { month: month(2027, 2), count: 1 },
      { month: month(2027, 4), count: 1 },
    ],
    attrition: 15,
    backfill: 2,
    season: [0.8, 0.9, 1.1, 0.9, 1, 1.2, 0.8, 0.7, 1.1, 1, 1.1, 1.4],
    nonSelling: 8,
    earliestHire: month(2027, 3),
    whatIfAttainment: 70,
    whatIfAttrition: 25,
  };

  // The same made-up plan three months in: planned in April 2027, with a
  // made-up total booked in January to March and a sales cycle lag of two
  // months. A new hire can start in May 2027 at the earliest.
  var MID_PERIOD = {};
  Object.keys(EXAMPLE).forEach(function (key) {
    MID_PERIOD[key] = EXAMPLE[key];
  });
  MID_PERIOD.planMonth = month(2027, 4);
  MID_PERIOD.booked = 1050000;
  MID_PERIOD.lag = 2;
  MID_PERIOD.earliestHire = month(2027, 5);

  var api = { EXAMPLE: EXAMPLE, MID_PERIOD: MID_PERIOD };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacitySample = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
