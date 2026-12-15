const dayMilliseconds = 86_400_000;

export function requireLocalDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    throw new Error('Expected a local calendar date');
  }

  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error('Expected a local calendar date');
  }
  return value;
}

export function mondayOf(value: string): string {
  const date = new Date(`${requireLocalDate(value)}T00:00:00Z`);
  const offset = (date.getUTCDay() + 6) % 7;
  return requireLocalDate(
    new Date(date.getTime() - offset * dayMilliseconds).toISOString().slice(0, 10),
  );
}

export function addDays(value: string, days: number): string {
  const next = new Date(Date.parse(`${value}T00:00:00Z`) + days * dayMilliseconds);
  if (next.getUTCFullYear() > 9999) return '9999-12-31';
  if (next.getUTCFullYear() < 1) return '0001-01-01';
  return next.toISOString().slice(0, 10);
}

export function daysBetween(start: string, end: string): number {
  return (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / dayMilliseconds;
}
