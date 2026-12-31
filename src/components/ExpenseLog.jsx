import { useState, useEffect } from 'react';
import { forecastExpenses } from '../utils/forecast';
import { getLog, saveLogEntry, reindexLog, recalcDaily } from '../utils/db';

const CAT_COLOR = {
  'Junk Food':     { bg: '#ef444422', text: '#ef4444', border: '#ef444455' },
  'Transport':     { bg: '#3b82f622', text: '#3b82f6', border: '#3b82f655' },
  'Shopping':      { bg: '#f59e0b22', text: '#f59e0b', border: '#f59e0b55' },
  'necessities':   { bg: '#10b98122', text: '#10b981', border: '#10b98155' },
  'Entertainment': { bg: '#8b5cf622', text: '#8b5cf6', border: '#8b5cf655' },
  'Healthy Food':  { bg: '#22c55e22', text: '#22c55e', border: '#22c55e55' },
  'Other':         { bg: '#6b728022', text: '#9ca3af', border: '#6b728055' },
};

export default function ExpenseLog({ uid, balance, onBalanceChange }) {
  const [log, setLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    getLog(uid).then(data => { setLog(data); setLoading(false); });
  }, [uid]);

  async function handleDelete(entry) {
    if (!confirm(`Delete "${entry.description}" (₹${entry.expense})?`)) return;
    const updated = await reindexLog(uid, log.filter(e => e.index !== entry.index));
    await recalcDaily(uid, updated, entry.date);
    await onBalanceChange(balance + entry.expense);
    setLog(updated);
  }

  async function handleEditSave(entry) {
    const newAmount = parseFloat(editing.value);
    if (isNaN(newAmount)) { setEditing(null); return; }
    const updated = log.map(e =>
      e.index === entry.index ? { ...e, expense: newAmount } : e
    );
    await saveLogEntry(uid, { ...entry, expense: newAmount });
    await recalcDaily(uid, updated, entry.date);
    setLog(updated);
    setEditing(null);
  }

  if (loading) return <div className="panel"><p className="empty">Loading…</p></div>;
  if (!log.length) return <div className="panel"><p className="empty">No expenses logged yet.</p></div>;

  const forecast = forecastExpenses(log);
  const money = value => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  return (
    <div className="panel">
      <h2>Expense Log <span className="count">{log.length} entries</span></h2>
      {forecast && <section className="monthly-forecast" aria-label="Monthly requirements estimate">
        <h3>Estimated monthly requirement</h3>
        <strong>{money(forecast.total)}</strong>
        <p>Recurring: {money(forecast.fixed)} · Other spending: {money(forecast.variable)}</p>
        <p>Next month’s estimate uses {forecast.days} days of history (up to 90), including days without spending. Recurring costs are converted to a monthly budget and counted once per matching description, category, merchant and frequency.</p>
        <small>{forecast.count < 5 || forecast.days < 14 ? 'Limited history — this estimate may change significantly. ' : ''}Assumes ongoing recurring bills and complete logs; yearly costs are spread across 12 months. This is a budget estimate, not a payment schedule.</small>
      </section>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Date</th><th>Amount</th>
              <th>Description</th><th>Category</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {log.map(entry => {
              const colors = CAT_COLOR[entry.category] || CAT_COLOR['Other'];
              return (
                <tr key={entry.index}>
                  <td className="idx">{entry.index}</td>
                  <td>{entry.date}</td>
                  <td className="amount">
                    {editing?.index === entry.index ? (
                      <input
                        className="inline-input"
                        type="number"
                        value={editing.value}
                        onChange={e => setEditing({ ...editing, value: e.target.value })}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleEditSave(entry);
                          if (e.key === 'Escape') setEditing(null);
                        }}
                        autoFocus
                      />
                    ) : `₹${entry.expense}`}
                  </td>
                  <td>{entry.description}{entry.recurring && <small className="recurrence-label">Repeats {entry.frequency}</small>}</td>
                  <td>
                    <span className="badge" style={{ background: colors.bg, color: colors.text, borderColor: colors.border }}>
                      {entry.category}
                    </span>
                  </td>
                  <td className="actions">
                    {editing?.index === entry.index ? (
                      <>
                        <button className="action-btn save" onClick={() => handleEditSave(entry)}>Save</button>
                        <button className="action-btn" onClick={() => setEditing(null)}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <button className="action-btn edit" onClick={() => setEditing({ index: entry.index, value: entry.expense })}>Edit</button>
                        <button className="action-btn del" onClick={() => handleDelete(entry)}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
