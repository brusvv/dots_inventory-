/** Pure date conversion helpers shared by domain and infrastructure modules. */
function di3ToDate_(value, fieldName) {
  var date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (isNaN(date.getTime())) throw new Error((fieldName || "Дата") + ": некорректная дата и время.");
  return date;
}

function di3ToMillis_(value) {
  if (value instanceof Date) return value.getTime();
  var date = new Date(value);
  return isNaN(date.getTime()) ? 0 : date.getTime();
}

/** Pure date conversion helpers shared by domain and infrastructure modules. */

/**
 * Strictly converts an input to a Date.
 * Returns a defensive copy for Date inputs and throws when the value is invalid.
 * @param {*} value Date-compatible input.
 * @param {string=} fieldName Label used in the validation error.
 * @return {Date}
 */
function di3ToDate_(value, fieldName) {
  var date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (isNaN(date.getTime())) throw new Error((fieldName || "Дата") + ": некорректная дата и время.");
  return date;
}

/**
 * Converts a Date-compatible input to epoch milliseconds.
 * Invalid values return 0; callers must treat 0 as the existing invalid/missing sentinel.
 * @param {*} value Date-compatible input.
 * @return {number}
 */
function di3ToMillis_(value) {
  if (value instanceof Date) return value.getTime();
  var date = new Date(value);
  return isNaN(date.getTime()) ? 0 : date.getTime();
}

/**
 * Public cross-module facade for strict date conversion.
 * Retains the legacy helper as the single implementation and compatibility seam.
 * @param {*} value Date-compatible input.
 * @param {string=} fieldName Label used in the validation error.
 * @return {Date}
 */
function di3ToDate(value, fieldName) {
  return di3ToDate_(value, fieldName);
}

/**
 * Public cross-module facade for tolerant epoch-millisecond conversion.
 * Retains the legacy helper as the single implementation and compatibility seam.
 * @param {*} value Date-compatible input.
 * @return {number}
 */
function di3ToMillis(value) {
  return di3ToMillis_(value);
}

/** Split a saved register effective date into date/time fields. */
