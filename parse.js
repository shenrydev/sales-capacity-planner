// Reads what is typed: a number, a month or a list of numbers. Pure text in,
// pure data out: no DOM and no network. Each reader returns null for a blank,
// NaN for text it cannot read, and never passes the text itself on.
//
// A month is a whole number: the year times 12, plus the month counted from 0.
// So January 2027 is 2027 * 12 + 0, and the next month is one more.
(function (root) {
  "use strict";

  var MIN_YEAR = 1990;
  var MAX_YEAR = 2100;
  var MAX_TEXT = 40;
  var MAX_LIST_TEXT = 600;
  var NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  var FULL = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

  // "$1,200,000", "1 200 000", "85%" and "0.5" are all read. A negative
  // number, an exponent or anything else is not.
  function number(text) {
    if (typeof text !== "string") return null;
    var value = text.trim();
    if (value === "") return null;
    if (value.length > MAX_TEXT) return NaN;
    value = value.replace(/^(CA\$|A\$|\$|\u20ac|\u00a3)\s*/, "").replace(/\s*%$/, "");
    if (/^\d{1,3}([ ,]\d{3})+(\.\d+)?$/.test(value)) value = value.replace(/[ ,]/g, "");
    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(value)) return NaN;
    var result = Number(value);
    return isFinite(result) ? result : NaN;
  }

  function monthIndex(year, month) {
    if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return NaN;
    return year * 12 + (month - 1);
  }

  // "2027-03", "2027/3", "3/2027", "03.2027", "Mar 2027" and "March 2027".
  function month(text) {
    if (typeof text !== "string") return null;
    var value = text.trim();
    if (value === "") return null;
    if (value.length > MAX_TEXT) return NaN;
    var m = value.match(/^(\d{4})[-\/.](\d{1,2})$/);
    if (m) return monthIndex(Number(m[1]), Number(m[2]));
    m = value.match(/^(\d{1,2})[-\/.](\d{4})$/);
    if (m) return monthIndex(Number(m[2]), Number(m[1]));
    m = value.match(/^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/);
    if (m) {
      var name = m[1].toLowerCase();
      var at = name.length === 3 ? NAMES.indexOf(name) : FULL.indexOf(name);
      if (at === -1) return NaN;
      return monthIndex(Number(m[2]), at + 1);
    }
    return NaN;
  }

  // A list of numbers split by commas, semicolons, spaces or line breaks,
  // such as "0, 25, 50, 75, 100". Returns { values, bad }. A blank is an
  // empty list. `bad` is true when any item is not a plain number, or when
  // there are more than `maxItems`, and then the values are empty.
  function list(text, maxItems) {
    var empty = { values: [], bad: false };
    if (typeof text !== "string") return empty;
    var value = text.trim();
    if (value === "") return empty;
    if (value.length > MAX_LIST_TEXT) return { values: [], bad: true };
    var items = value.split(/[\s,;]+/).filter(function (item) {
      return item !== "";
    });
    if (items.length > maxItems) return { values: [], bad: true };
    var values = [];
    for (var i = 0; i < items.length; i++) {
      if (!/^(\d{1,9}(\.\d{1,6})?|\.\d{1,6})%?$/.test(items[i])) return { values: [], bad: true };
      values.push(Number(items[i].replace(/%$/, "")));
    }
    return { values: values, bad: false };
  }

  // A list of months with a count for each, split by commas, semicolons or
  // line breaks, such as "2027-03 x 2, Jun 2027". An item with no count is
  // one. Returns { rows, bad }, each row a { month, count }. A blank is an
  // empty list. `bad` is true when any item cannot be read, a count is not
  // above zero or over `maxCount`, or there are more than `maxItems`, and
  // then the rows are empty.
  function rows(text, maxItems, maxCount) {
    var empty = { rows: [], bad: false };
    var refused = { rows: [], bad: true };
    if (typeof text !== "string") return empty;
    var value = text.trim();
    if (value === "") return empty;
    if (value.length > MAX_LIST_TEXT) return refused;
    var items = value.split(/[,;\n]+/).map(function (item) {
      return item.trim();
    }).filter(function (item) {
      return item !== "";
    });
    if (items.length > maxItems) return refused;
    var found = [];
    for (var i = 0; i < items.length; i++) {
      var parts = items[i].match(/^(.*?)(?:\s*[xX*]\s*(\d{1,9}(?:\.\d{1,4})?))?$/);
      var at = month(parts[1]);
      var count = parts[2] === undefined ? 1 : Number(parts[2]);
      if (at === null || isNaN(at) || !(count > 0) || count > maxCount) return refused;
      found.push({ month: at, count: count });
    }
    return { rows: found, bad: false };
  }

  var api = { MIN_YEAR: MIN_YEAR, MAX_YEAR: MAX_YEAR, number: number, month: month, monthIndex: monthIndex, list: list, rows: rows };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacityParse = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
