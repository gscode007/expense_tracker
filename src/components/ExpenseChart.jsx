import { useEffect, useState } from 'react';
import { getDaily } from '../utils/db';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Dot,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-date">{label}</p>
      <p className="chart-tooltip-value">₹{payload[0].value.toFixed(2)}</p>
    </div>
  );
}

export default function ExpenseChart({ uid }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDaily(uid).then(daily => {
      setData(daily.map(d => ({ date: d.date, expense: Number(d.expense) })));
      setLoading(false);
    });
  }, [uid]);

  if (loading) return <div className="panel"><p className="empty">Loading…</p></div>;
  if (!data.length) return <div className="panel"><p className="empty">No data to chart yet.</p></div>;

  const max = Math.max(...data.map(d => d.expense));

  return (
    <div className="panel">
      <h2>Daily Expenses Chart</h2>
      <div style={{ width: '100%', height: 360 }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 12, right: 24, left: 8, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tick={{ fill: 'var(--text)', fontSize: 12 }}
              angle={-35}
              textAnchor="end"
              interval={0}
            />
            <YAxis
              tick={{ fill: 'var(--text)', fontSize: 12 }}
              tickFormatter={v => `₹${v}`}
              domain={[0, max * 1.15 || 100]}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="expense"
              stroke="var(--accent)"
              strokeWidth={2.5}
              dot={<Dot r={5} fill="var(--accent)" stroke="var(--bg)" strokeWidth={2} />}
              activeDot={{ r: 7, fill: 'var(--accent)' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
