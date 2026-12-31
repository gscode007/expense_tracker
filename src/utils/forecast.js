const DAY = 86400000;
export function forecastExpenses(entries, now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const start = today - 89 * DAY;
  const valid = entries.filter(e => Number.isFinite(Number(e.expense)) && Number(e.expense) > 0 && Number.isFinite(Date.parse(e.date)) && Date.parse(e.date) <= today);
  if (!valid.length) return null;
  const recent = valid.filter(e => Date.parse(e.date) >= start);
  const first = Math.max(start, Math.min(...valid.map(e => Date.parse(e.date))));
  const days = Math.max(1, Math.round((today - first) / DAY) + 1);
  const monthDays = new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate();
  const rates = { daily: monthDays, weekly: monthDays / 7, monthly: 1, yearly: 1 / 12 };
  const recurring = new Map();
  // Repeated records of the same bill represent one ongoing commitment.
  for (const e of [...valid].sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index)) {
    if (e.recurring && rates[e.frequency]) {
      const key = JSON.stringify([e.description.trim().toLowerCase(), e.category, e.merchant || '', e.frequency]);
      recurring.set(key, Number(e.expense) * rates[e.frequency]);
    }
  }
  const fixed = [...recurring.values()].reduce((a, b) => a + b, 0);
  const variable = recent.filter(e => !(e.recurring && rates[e.frequency])).reduce((sum, e) => sum + Number(e.expense), 0) / days * monthDays;
  return { total: fixed + variable, fixed, variable, days, count: recent.length };
}
