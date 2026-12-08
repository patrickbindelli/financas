/**
 * Dates and the Periods they fall in. Test data shared by the unit tests of
 * `periodOf` and the integration test of the database's `period_of`, so the
 * two implementations can't drift apart.
 */
export const PERIOD_CASES = [
  ["2027-01-31", "2027-02-01"],
  ["2027-01-30", "2027-01-01"],
  ["2027-02-27", "2027-02-01"],
  ["2027-02-28", "2027-03-01"],
  ["2026-12-31", "2027-01-01"],
  ["2027-03-15", "2027-03-01"],
  ["2028-02-28", "2028-02-01"],
  ["2028-02-29", "2028-03-01"],
] as const;
