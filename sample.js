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

  var api = { EXAMPLE: EXAMPLE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacitySample = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
