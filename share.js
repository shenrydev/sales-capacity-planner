// Packs the inputs into the part of a link after the "#", and reads them
// back. Browsers never send that part of an address to a server.
// Pure text in, pure data out: no DOM and no network.
//
// The format is "v=1" followed by "&key=value" pairs from a fixed list:
//   cur  the currency code            st  first month of the period, as 2027-01
//   n    months in the period         t   bookings target
//   q    quota for a ramped rep, a year
//   a    attainment percent           rp  the ramp, as 0_25_50_75_100
//   rr   fully ramped reps today      tm  the team, as 2026-11x2_2026-12x1
//   hi   planned hires, same shape    at  annual attrition percent
//   bf   months to backfill           se  twelve seasonality weights, as 1_1_1.2
//   ns   non-selling time percent     eh  earliest month a new hire can start
//   wa   what-if attainment percent   wt  what-if annual attrition percent
//   bk   bookings closed so far       pm  the month the plan is made in
//   lg   sales cycle lag in months
//   c    cost of one rep for a year   dp  dated departures, as 2027-03x1_2027-06x2
//   es   empty seats by the month each is filled, same shape
//   t1   the first team's own target, used when there is more than one team
// A team after the first has its own keys, each ending in the team's number
// from 2 to 6: t2 its target, q2 its quota, a2 its attainment, rr2 its fully
// ramped reps, c2 its cost, rp2 its ramp, tm2 its reps still ramping, hi2 its
// planned hires, dp2 its dated departures and es2 its empty seats.
// Everything from bk on was added later. A link without those keys opens as
// it always did.
// Every number is plain digits with at most four decimal places, and every
// month is a year and a month. Anything that is not exactly that is ignored
// whole.
(function (root) {
  "use strict";

  var VERSION = "v=1";
  // A fragment longer than this is not even looked at.
  var MAX_LENGTH = 10000;
  var CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD"];
  var MAX_ROWS = 30;
  // The most rows in a list of departures or empty seats, and in each list
  // of a team after the first.
  var MAX_DATED = 12;
  var MAX_TEAMS = 6;
  var MAX_RAMP = 36;
  var MAX_REPS = 100000;
  var MAX_WEIGHT = 1000000;
  // The key in the link, the name of the value, the most it may be, and
  // whether it must be a whole number of at least this much.
  var NUMBERS = [
    ["n", "months", 36, 1],
    ["t", "target", 1e12, null],
    ["q", "quota", 1e12, null],
    ["a", "attainment", 1000, null],
    ["rr", "rampedReps", MAX_REPS, null],
    ["at", "attrition", 100, null],
    ["bf", "backfill", 36, 0],
    ["ns", "nonSelling", 100, null],
    ["wa", "whatIfAttainment", 1000, null],
    ["wt", "whatIfAttrition", 100, null],
    ["bk", "booked", 1e12, null],
    ["lg", "lag", 36, 0],
    ["c", "cost", 1e12, null],
    ["t1", "teamTarget", 1e12, null],
  ];
  var MONTHS = [
    ["st", "startMonth"],
    ["eh", "earliestHire"],
    ["pm", "planMonth"],
  ];
  // The key, the name and the most rows.
  var ROWS = [
    ["tm", "team", MAX_ROWS],
    ["hi", "hires", MAX_ROWS],
    ["dp", "departures", MAX_DATED],
    ["es", "seats", MAX_DATED],
  ];
  // The keys of a team after the first, before the team's number.
  var TEAM_NUMBERS = [
    ["t", "target", 1e12, null],
    ["q", "quota", 1e12, null],
    ["a", "attainment", 1000, null],
    ["rr", "rampedReps", MAX_REPS, null],
    ["c", "cost", 1e12, null],
  ];
  var TEAM_ROWS = [
    ["tm", "team", MAX_DATED],
    ["hi", "hires", MAX_DATED],
    ["dp", "departures", MAX_DATED],
    ["es", "seats", MAX_DATED],
  ];
  var TEAM_KEY = /^([a-z]{1,2})([2-6])$/;
  var NUMBER = /^\d{1,13}(\.\d{1,4})?$/;
  var MONTH = /^(\d{4})-(\d{2})$/;

  // A month as the link writes it, turned into a month number, or null.
  function readMonth(text) {
    var m = typeof text === "string" ? text.match(MONTH) : null;
    if (!m) return null;
    var year = Number(m[1]);
    var month = Number(m[2]);
    if (year < 1990 || year > 2100 || month < 1 || month > 12) return null;
    return year * 12 + (month - 1);
  }

  function monthText(index) {
    if (typeof index !== "number" || !isFinite(index) || Math.floor(index) !== index) return "";
    var year = Math.floor(index / 12);
    var month = (index % 12) + 1;
    if (year < 1990 || year > 2100) return "";
    return year + "-" + (month < 10 ? "0" + month : String(month));
  }

  // A number as the link writes it, or "" when it cannot be written safely.
  function numberText(value, max, wholeFrom) {
    if (typeof value !== "number" || !isFinite(value) || value < 0 || value > max) return "";
    if (wholeFrom !== null && wholeFrom !== undefined && (Math.floor(value) !== value || value < wholeFrom)) return "";
    var text = String(Math.round(value * 10000) / 10000);
    return NUMBER.test(text) ? text : "";
  }

  function readNumber(text, max, wholeFrom) {
    if (!NUMBER.test(text)) return null;
    var value = Number(text);
    if (!isFinite(value) || value > max) return null;
    if (wholeFrom !== null && wholeFrom !== undefined && (Math.floor(value) !== value || value < wholeFrom)) return null;
    return value;
  }

  // A list of numbers, or "" when any of them cannot be written.
  function listText(list, max, most, exactly) {
    if (!Array.isArray(list) || list.length === 0 || list.length > most) return "";
    if (exactly && list.length !== exactly) return "";
    var parts = [];
    for (var i = 0; i < list.length; i++) {
      var text = numberText(list[i], max, null);
      if (text === "") return "";
      parts.push(text);
    }
    return parts.join("_");
  }

  function readList(text, max, most, exactly) {
    var parts = text.split("_");
    if (parts.length > most || (exactly && parts.length !== exactly)) return null;
    var values = [];
    for (var i = 0; i < parts.length; i++) {
      var value = readNumber(parts[i], max, null);
      if (value === null) return null;
      values.push(value);
    }
    return values;
  }

  // Rows of a month and a count. A row that cannot be written is left out,
  // and so is one whose count rounds to zero, which the reader would refuse.
  function rowsText(rows, most) {
    if (!Array.isArray(rows)) return "";
    var parts = [];
    rows.slice(0, most).forEach(function (row) {
      if (!row) return;
      var month = monthText(row.month);
      var count = numberText(row.count, MAX_REPS, null);
      if (month !== "" && count !== "" && Number(count) > 0) parts.push(month + "x" + count);
    });
    return parts.join("_");
  }

  function readRows(text, most) {
    var parts = text.split("_");
    if (parts.length > most) return null;
    var rows = [];
    for (var i = 0; i < parts.length; i++) {
      var at = parts[i].indexOf("x");
      if (at < 1) return null;
      var month = readMonth(parts[i].slice(0, at));
      var count = readNumber(parts[i].slice(at + 1), MAX_REPS, null);
      if (month === null || count === null || count <= 0) return null;
      rows.push({ month: month, count: count });
    }
    return rows;
  }

  // values: { currency, startMonth, months, target, quota, attainment, ramp,
  //           rampedReps, team, hires, attrition, backfill, season,
  //           nonSelling, earliestHire, whatIfAttainment, whatIfAttrition,
  //           booked, planMonth, lag, cost, departures, seats, teamTarget,
  //           extra }
  // A value that is missing or not valid is left out of the link.
  function encode(values) {
    var source = values || {};
    var parts = [VERSION];
    function add(key, text) {
      if (text !== "") parts.push(key + "=" + text);
    }
    if (CURRENCIES.indexOf(source.currency) !== -1) parts.push("cur=" + source.currency);
    MONTHS.forEach(function (entry) {
      add(entry[0], monthText(source[entry[1]]));
    });
    NUMBERS.forEach(function (entry) {
      add(entry[0], numberText(source[entry[1]], entry[2], entry[3]));
    });
    add("rp", listText(source.ramp, 100, MAX_RAMP, 0));
    add("se", listText(source.season, MAX_WEIGHT, 12, 12));
    ROWS.forEach(function (entry) {
      add(entry[0], rowsText(source[entry[1]], entry[2]));
    });
    // The teams after the first. The first item of the list is team 2.
    (Array.isArray(source.extra) ? source.extra : []).slice(0, MAX_TEAMS - 1).forEach(function (team, index) {
      if (!team) return;
      var number = String(index + 2);
      TEAM_NUMBERS.forEach(function (entry) {
        add(entry[0] + number, numberText(team[entry[1]], entry[2], entry[3]));
      });
      add("rp" + number, listText(team.ramp, 100, MAX_RAMP, 0));
      TEAM_ROWS.forEach(function (entry) {
        add(entry[0] + number, rowsText(team[entry[1]], entry[2]));
      });
    });
    return parts.join("&");
  }

  function find(table, key) {
    for (var i = 0; i < table.length; i++) if (table[i][0] === key) return table[i];
    return null;
  }

  // Returns the values, with null for each one the link leaves out, or null
  // when the text is not a well formed link. A leading "#" is allowed. Each
  // value is turned into a number, a month number or a listed code, so no
  // text from the link is ever passed on.
  function decode(fragment) {
    if (typeof fragment !== "string" || fragment.length > MAX_LENGTH) return null;
    var text = fragment.charAt(0) === "#" ? fragment.slice(1) : fragment;
    if (!/^[a-zA-Z0-9=&._\-]+$/.test(text)) return null;
    var parts = text.split("&");
    if (parts[0] !== VERSION || parts.length < 2) return null;
    var values = { currency: null, ramp: null, season: null, extra: null };
    NUMBERS.concat(MONTHS, ROWS).forEach(function (entry) {
      values[entry[1]] = null;
    });
    // One team after the first, with a blank for each value its keys leave out.
    function teamAt(number) {
      if (values.extra === null) values.extra = [];
      while (values.extra.length < number - 1) values.extra.push(null);
      if (values.extra[number - 2] === null) {
        var team = { ramp: null };
        TEAM_NUMBERS.concat(TEAM_ROWS).forEach(function (entry) {
          team[entry[1]] = null;
        });
        values.extra[number - 2] = team;
      }
      return values.extra[number - 2];
    }
    var seen = [];
    for (var i = 1; i < parts.length; i++) {
      var at = parts[i].indexOf("=");
      if (at < 1) return null;
      var key = parts[i].slice(0, at);
      var value = parts[i].slice(at + 1);
      if (seen.indexOf(key) !== -1) return null;
      seen.push(key);
      var read = null;
      var name = "";
      var entry = find(NUMBERS, key);
      var own = entry ? null : key.match(TEAM_KEY);
      if (own) {
        // A key of a team after the first: the short key, then 2 to 6.
        if (own[1] === "rp") read = readList(value, 100, MAX_RAMP, 0);
        else if ((entry = find(TEAM_NUMBERS, own[1]))) read = readNumber(value, entry[2], entry[3]);
        else if ((entry = find(TEAM_ROWS, own[1]))) read = readRows(value, entry[2]);
        else return null;
        if (read === null) return null;
        teamAt(Number(own[2]))[own[1] === "rp" ? "ramp" : entry[1]] = read;
        continue;
      }
      if (key === "cur") {
        name = "currency";
        read = CURRENCIES.indexOf(value) === -1 ? null : value;
      } else if (key === "rp") {
        name = "ramp";
        read = readList(value, 100, MAX_RAMP, 0);
      } else if (key === "se") {
        name = "season";
        read = readList(value, MAX_WEIGHT, 12, 12);
      } else if (entry) {
        name = entry[1];
        read = readNumber(value, entry[2], entry[3]);
      } else if ((entry = find(MONTHS, key))) {
        name = entry[1];
        read = readMonth(value);
      } else if ((entry = find(ROWS, key))) {
        name = entry[1];
        read = readRows(value, entry[2]);
      } else return null;
      if (read === null) return null;
      values[name] = read;
    }
    return values;
  }

  var api = { VERSION: VERSION, MAX_LENGTH: MAX_LENGTH, MAX_TEAMS: MAX_TEAMS, CURRENCIES: CURRENCIES, encode: encode, decode: decode };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacityShare = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
