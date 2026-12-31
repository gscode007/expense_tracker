import { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './utils/firebase';
import { getBalance, setBalance } from './utils/db';
import Login from './components/Login';
import AddExpense from './components/AddExpense';
import ExpenseLog from './components/ExpenseLog';
import DailyView from './components/DailyView';
import ExpenseChart from './components/ExpenseChart';
import './App.css';

const TABS = [
  { label: 'Add',   icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>
    </svg>
  )},
  { label: 'Log',   icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
      <circle cx="3" cy="6" r="1" fill="currentColor"/><circle cx="3" cy="12" r="1" fill="currentColor"/><circle cx="3" cy="18" r="1" fill="currentColor"/>
    </svg>
  )},
  { label: 'Daily', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  )},
  { label: 'Chart', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  )},
];

export default function App() {
  const [user, setUser] = useState(undefined);
  const [active, setActive] = useState(0);
  const [balance, setBalanceState] = useState(0);
  const [displayBalance, setDisplayBalance] = useState(0);
  const [balanceDir, setBalanceDir] = useState(null);
  const [fundsPopup, setFundsPopup] = useState(false);
  const [fundsInput, setFundsInput] = useState('');
  const animRef = useRef(null);
  const prevBalanceRef = useRef(0);

  useEffect(() => {
    return onAuthStateChanged(auth, u => setUser(u ?? null));
  }, []);

  useEffect(() => {
    if (user) getBalance(user.uid).then(setBalanceState);
  }, [user]);

  useEffect(() => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    const from = prevBalanceRef.current;
    const to = balance;
    prevBalanceRef.current = to;
    if (from !== to) setBalanceDir(to > from ? 'up' : 'down');
    const duration = 600;
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayBalance(from + (to - from) * eased);
      if (t < 1) { animRef.current = requestAnimationFrame(tick); }
      else { setDisplayBalance(to); setTimeout(() => setBalanceDir(null), 400); }
    }
    animRef.current = requestAnimationFrame(tick);
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [balance]);

  async function handleBalanceChange(newBalance) {
    setBalanceState(newBalance);
    await setBalance(user.uid, newBalance);
  }

  async function handleAddFunds(e) {
    e.preventDefault();
    const amount = parseFloat(fundsInput);
    if (!amount || amount <= 0) return;
    await handleBalanceChange(balance + amount);
    setFundsInput('');
    setFundsPopup(false);
  }

  if (user === undefined) return <div className="loading">Loading…</div>;
  if (!user) return <Login />;

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-title">
          <span className="app-icon">₹</span>
          <h1>Expense Tracker</h1>
        </div>
        <div className="user-area">
          <div className="balance-wrap">
            <button className="balance-chip" onClick={() => setFundsPopup(true)} title="Add funds">
              <span className="balance-chip-label">Balance</span>
              <span className={`balance-chip-amount${balanceDir ? ` balance-${balanceDir}` : ''}`}>
                ₹{displayBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </button>
            {fundsPopup && (
              <div className="funds-overlay" onClick={() => setFundsPopup(false)}>
                <form className="funds-popup" onClick={e => e.stopPropagation()} onSubmit={handleAddFunds}>
                  <p className="funds-popup-title">Add Received Funds</p>
                  <input
                    type="number"
                    className="funds-input"
                    placeholder="Amount (₹)"
                    value={fundsInput}
                    onChange={e => setFundsInput(e.target.value)}
                    min="0"
                    step="0.01"
                    autoFocus
                  />
                  <div className="funds-popup-actions">
                    <button type="button" className="btn secondary" onClick={() => setFundsPopup(false)}>Cancel</button>
                    <button type="submit" className="btn primary">Add</button>
                  </div>
                </form>
              </div>
            )}
          </div>
          <img src={user.photoURL} alt={user.displayName} className="avatar" referrerPolicy="no-referrer" title={user.displayName} />
          <button className="signout-btn" onClick={() => signOut(auth)} title="Sign out">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
        </div>
      </header>

      <main className="app-main">
        {active === 0 && <AddExpense uid={user.uid} balance={balance} onBalanceChange={handleBalanceChange} />}
        {active === 1 && <ExpenseLog uid={user.uid} balance={balance} onBalanceChange={handleBalanceChange} />}
        {active === 2 && <DailyView uid={user.uid} />}
        {active === 3 && <ExpenseChart uid={user.uid} />}
      </main>

      <nav className="bottom-nav">
        {TABS.map((tab, i) => (
          <button
            key={tab.label}
            className={`bottom-tab ${active === i ? 'active' : ''}`}
            onClick={() => setActive(i)}
          >
            <span className="bottom-tab-icon">{tab.icon}</span>
            <span className="bottom-tab-label">{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
