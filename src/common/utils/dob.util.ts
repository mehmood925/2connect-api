export function dobFromAge(age: number, now = new Date()): string {
  const n = Number(age);
  if (!Number.isInteger(n) || n < 0 || n > 130) {
    throw new Error('Invalid age');
  }

  const y = now.getUTCFullYear() - n;
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();

  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');

  // Sequelize DATEONLY likes 'YYYY-MM-DD'
  return `${y}-${mm}-${dd}`;
}
