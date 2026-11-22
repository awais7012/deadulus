// Controller-owned record of which catalogue rows are inserted test data. The marker of record lives in
// the `setup` table (`footwear-test-data`, written by foundation/api/scripts/seed-footwear-test-data.mjs);
// this constant lets the UI label those rows without putting provenance text in customer copy.
export const TEST_DATA_CATEGORIES = ["Footwear"];

export function isTestDataCategory(category?: string | null): boolean {
  return !!category && TEST_DATA_CATEGORIES.includes(category);
}
