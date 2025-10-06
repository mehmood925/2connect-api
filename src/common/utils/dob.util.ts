/**
 * Convert an age (in whole years) to a DOB string 'YYYY-MM-DD'.
 * - Uses **UTC** date parts to avoid timezone issues.
 * - Keeps month/day equal to "today" (in UTC) and subtracts `age` years.
 *   e.g., age=25 on 2025-10-06 -> '2000-10-06'
 *
 * @param age Whole number in [0, 130]
 * @param now Optional reference date (defaults to current date/time)
 * @returns DOB string in 'YYYY-MM-DD' (Sequelize DATEONLY friendly)
 * @throws Error if age is not an integer or out of range
 */
export function dobFromAge(age: number, now = new Date()): string {
  const n = Number(age);

  // Validate: must be an integer within a sane human range
  if (!Number.isInteger(n) || n < 0 || n > 130) {
    throw new Error('Invalid age');
  }

  // Get UTC parts to avoid off-by-one day due to local timezone shifts
  const y = now.getUTCFullYear() - n;   // birth year
  const m = now.getUTCMonth() + 1;      // 1-12
  const d = now.getUTCDate();           // 1-31

  // Zero-pad month/day to keep 'YYYY-MM-DD'
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');

  // Return a DATEONLY-compatible string
  return `${y}-${mm}-${dd}`;
}
