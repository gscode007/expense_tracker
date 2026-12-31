import { useState, useEffect } from 'react';
import { getDaily } from '../utils/db';

export default function DailyView({ uid }) {
  const [daily, setDaily] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    getDaily(uid).then(data => { setDaily(data); setLoading(false); });
  }, [uid]);

  if (loading) return <div className="panel"><p className="empty">Loading…</p></div>;
  if (!daily.length) return <div className="panel"><p className="empty">No daily data yet.</p></div>;

  const filtered = filter ? daily.filter(d => d.date === filter) : daily;
  const grandTotal = filtered.reduce((s, d) => s + Number(d.expense), 0);

  return (
    <div className="panel">
      <h2>Daily Totals</h2>
      <div className="filter-row">
        <div className="field inline">
          <label>Filter by date</label>
          <input type="date" value={filter} onChange={e => setFilter(e.target.value)} />
        </div>
        {filter && (
          <button className="btn secondary small" onClick={() => setFilter('')}>Clear</button>
        )}
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>#</th><th>Date</th><th>Total Spent</th></tr>
          </thead>
          <tbody>
            {filtered.map(d => (
              <tr key={d.date}>
                <td className="idx">{d.index}</td>
                <td>{d.date}</td>
                <td className="amount">₹{Number(d.expense).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="total-bar">
        <span>{filter ? `Total for ${filter}` : 'Grand total'}</span>
        <strong>₹{grandTotal.toFixed(2)}</strong>
      </div>
    </div>
  );
}
