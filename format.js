// Turns numbers and months into the words shown on the page and in the
// downloads. Pure: no DOM and no network. A month is a whole number: the year
// times 12, plus the month counted from 0, so no time zone can move one.
(function (root) {
  "use strict";

  // The currencies the page offers. The code picks the symbol and nothing else.
  var CURRENCIES = { USD: "$", EUR: "\u20ac", GBP: "\u00a3", CAD: "CA$", AUD: "A$" };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function isNumber(value) {
    return typeof value === "number" && isFinite(value);
  }

  function symbol(currency) {
    return Object.prototype.hasOwnProperty.call(CURRENCIES, currency) ? CURRENCIES[currency] : CURRENCIES.USD;
  }

  function commas(digits) {
    // A number too large to write out in digits is left as it is.
    return /^\d+$/.test(digits) ? digits.replace(/\B(?=(\d{3})+$)/g, ",") : digits;
  }

  // A whole number with commas between the thousands.
  function count(value) {
    if (!isNumber(value)) return "";
    var whole = Math.round(Math.abs(value));
    return (value < 0 && whole > 0 ? "-" : "") + commas(String(whole));
  }

  // An amount of money, rounded to the whole unit.
  function money(value, currency) {
    if (!isNumber(value)) return "";
    var text = count(value);
    return text.charAt(0) === "-" ? "-" + symbol(currency) + text.slice(1) : symbol(currency) + text;
  }

  // A number with at most two decimal places and no trailing zeros, such as
  // "7.25", "8" or "0.5". Used for reps, which are often not whole.
  function decimal(value) {
    if (!isNumber(value)) return "";
    var rounded = Math.round(Math.abs(value) * 100) / 100;
    var text = rounded.toFixed(2);
    if (!/^\d+\.\d\d$/.test(text)) return String(value);
    var parts = text.split(".");
    var tail = parts[1].replace(/0+$/, "");
    return (value < 0 && rounded > 0 ? "-" : "") + commas(parts[0]) + (tail === "" ? "" : "." + tail);
  }

  // A percent with at most one decimal place, such as "25%" or "33.3%".
  function percent(value) {
    if (!isNumber(value)) return "";
    return String(Math.round(value * 10) / 10) + "%";
  }

  function two(value) {
    return value < 10 ? "0" + value : String(value);
  }

  // A month number as "Feb 2027".
  function month(index) {
    if (!isNumber(index)) return "";
    var whole = Math.round(index);
    return MONTHS[((whole % 12) + 12) % 12] + " " + Math.floor(whole / 12);
  }

  // A month number as "2027-02".
  function isoMonth(index) {
    if (!isNumber(index)) return "";
    var whole = Math.round(index);
    return Math.floor(whole / 12) + "-" + two((((whole % 12) + 12) % 12) + 1);
  }

  // A count with its noun: "1 hire", "2 hires".
  function plural(value, one, many) {
    return count(value) + " " + (value === 1 ? one : many);
  }

  var api = {
    CURRENCIES: CURRENCIES,
    MONTHS: MONTHS,
    symbol: symbol,
    count: count,
    money: money,
    decimal: decimal,
    percent: percent,
    month: month,
    isoMonth: isoMonth,
    plural: plural,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacityFormat = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
