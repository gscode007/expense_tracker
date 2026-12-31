const LOG_KEY = 'expense_log';
const DAILY_KEY = 'expense_daily';

const INITIAL_LOG = [
  { index: 1, date: '2026-03-02', expense: 93, description: 'coffee', category: 'necessities' },
  { index: 2, date: '2026-03-02', expense: 20, description: 'chocolate', category: 'Junk Food' },
  { index: 3, date: '2026-03-02', expense: 79, description: 'icecream', category: 'Junk Food' },
  { index: 4, date: '2026-03-02', expense: 688, description: 'KFC', category: 'Junk Food' },
];

const INITIAL_DAILY = [
  { index: 1, date: '2026-03-02', expense: 880 },
  { index: 2, date: '2026-03-03', expense: 0 },
];

export function getLog() {
  const data = localStorage.getItem(LOG_KEY);
  if (!data) {
    localStorage.setItem(LOG_KEY, JSON.stringify(INITIAL_LOG));
    return INITIAL_LOG;
  }
  return JSON.parse(data);
}

export function saveLog(log) {
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
}

export function getDaily() {
  const data = localStorage.getItem(DAILY_KEY);
  if (!data) {
    localStorage.setItem(DAILY_KEY, JSON.stringify(INITIAL_DAILY));
    return INITIAL_DAILY;
  }
  return JSON.parse(data);
}

export function saveDaily(daily) {
  localStorage.setItem(DAILY_KEY, JSON.stringify(daily));
}

export function recalcDaily(log, date) {
  const daily = getDaily();
  const total = log
    .filter(e => e.date === date)
    .reduce((sum, e) => sum + Number(e.expense), 0);
  const existing = daily.find(d => d.date === date);
  if (existing) {
    existing.expense = total;
  } else {
    const maxIdx = daily.reduce((m, d) => Math.max(m, d.index), 0);
    daily.push({ index: maxIdx + 1, date, expense: total });
  }
  saveDaily(daily);
  return daily;
}
