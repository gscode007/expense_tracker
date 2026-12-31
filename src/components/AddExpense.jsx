import { useState, useEffect, useRef, useEffectEvent } from 'react';
import jsQR from 'jsqr';
import { getLog, saveLogEntry, recalcDaily } from '../utils/db';
import { classifyExpense, CATEGORIES } from '../utils/gemini';

function parseUpiUri(raw) {
  if (!raw || !raw.toLowerCase().startsWith('upi://')) return null;
  try {
    const url = new URL(raw);
    const pa = url.searchParams.get('pa');
    if (url.hostname.toLowerCase() != 'pay' || !pa) return null;
    return {
      pa,
      uri: url.toString(),
      pn: url.searchParams.get('pn') || 'Merchant',
      mc: url.searchParams.get('mc') || '',
    };
  } catch {
    return null;
  }
}

function buildUpiUri(merchant, amount, note) {
  const url = new URL(merchant.uri || 'upi://pay');
  url.searchParams.set('pa', merchant.pa);
  url.searchParams.set('pn', merchant.pn);
  url.searchParams.set('am', Number(amount).toFixed(2));
  url.searchParams.set('cu', 'INR');
  if (note) url.searchParams.set('tn', note);
  const query = url.searchParams.toString();
  if (/Android/i.test(navigator.userAgent)) {
    return `intent://pay?${query}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`;
  }
  return `gpay://upi/pay?${query}`;
}

export default function AddExpense({ uid, balance, onBalanceChange }) {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [classifying, setClassifying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [merchant, setMerchant] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanError, setScanError] = useState(null);
  const [pendingPayment, setPendingPayment] = useState(null);
  const videoRef = useRef(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [recurring, setRecurring] = useState(false);
  const [frequency, setFrequency] = useState('monthly');
  const [uploading, setUploading] = useState(false);

  function decodeCanvas(canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' })?.data;
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setScanError(null);
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const decoded = decodeCanvas(canvas);
      const parsed = parseUpiUri(decoded);
      if (!parsed) throw new Error(decoded ? 'This QR is not a UPI payment QR.' : 'No readable QR found. Try a clearer, cropped image.');
      acceptScan(parsed);
    } catch (err) {
      setScanError(err.message || 'Could not read this image. Try PNG or JPG.');
    } finally {
      bitmap?.close();
      setUploading(false);
    }
  }

  function showToast(msg, type = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  useEffect(() => {
    if (!scannerOpen) return;
    let disposed = false;
    let stream;
    let timer;
    const canvas = document.createElement('canvas');
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (disposed) { stream.getTracks().forEach(t => t.stop()); return; }
        const track = stream.getVideoTracks()[0];
        const capabilities = track?.getCapabilities?.();
        if (capabilities?.focusMode?.includes?.('continuous')) {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        function scan() {
          if (disposed) return;
          if (video.readyState >= 2 && video.videoWidth) {
            canvas.width = Math.min(video.videoWidth, 960);
            canvas.height = Math.round(video.videoHeight * canvas.width / video.videoWidth);
            canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
            const decoded = decodeCanvas(canvas);
            const parsed = parseUpiUri(decoded);
            if (parsed) { onCameraScan(parsed); return; }
            if (decoded) setScanError('Not a UPI QR code. Try again.');
          }
          timer = setTimeout(scan, 150);
        }
        scan();
      } catch {
        if (!disposed) setScanError('Camera unavailable. Check permissions or upload a QR image.');
      }
    }
    start();
    return () => {
      disposed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [scannerOpen]);

  function acceptScan(parsed) {
    setMerchant(parsed);
    setScannerOpen(false);
    setScanError(null);
    if (Number.isFinite(Number(amount)) && Number(amount) > 0) {
      launchPayment(parsed);
    } else {
      showToast('QR detected. Enter an amount, then tap Pay with Google Pay.');
    }
  }
  const onCameraScan = useEffectEvent(acceptScan);

  useEffect(() => {
    if (!pendingPayment) return;
    let leftPage = document.visibilityState === 'hidden';
    function onVisibility() {
      if (document.visibilityState === 'hidden') leftPage = true;
      else if (leftPage) setReviewOpen(true);
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pendingPayment]);

  async function handleClassify() {
    if (!description.trim()) return;
    setClassifying(true);
    const cat = await classifyExpense(description);
    setCategory(cat);
    setClassifying(false);
  }

  async function savePayment({ amount, merchant, description, category, date, recurring, frequency }) {
    setSaving(true);
    try {
      const log = await getLog(uid);
      const maxIdx = log.reduce((m, e) => Math.max(m, e.index), 0);
      const entry = {
        index: maxIdx + 1,
        date,
        expense: parseFloat(amount),
        description: description || merchant.pn,
        category: category || 'Other',
        recurring,
        frequency: recurring ? frequency : null,
        merchant: merchant.pa,
      };
      await saveLogEntry(uid, entry);
      await recalcDaily(uid, [...log, entry], date);
      await onBalanceChange(balance - parseFloat(amount));
      showToast(`Paid ₹${amount} to ${merchant.pn}`);
      setAmount('');
      setDescription('');
      setCategory('');
      setRecurring(false);
      setMerchant(null);
      setPendingPayment(null);
      setReviewOpen(false);
    } catch (err) {
      showToast('Failed to save. Try again.', 'error');
      console.error(err);
    }
    setSaving(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0 || !description.trim() || !category || !date) {
      showToast('Please fill all fields and select a category', 'error');
      return;
    }
    setSaving(true);
    try {
      const log = await getLog(uid);
      const maxIdx = log.reduce((m, e) => Math.max(m, e.index), 0);
      const entry = {
        index: maxIdx + 1,
        date,
        expense: parseFloat(amount),
        description,
        category,
        recurring,
        frequency: recurring ? frequency : null,
      };
      await saveLogEntry(uid, entry);
      await recalcDaily(uid, [...log, entry], date);
      await onBalanceChange(balance - parseFloat(amount));
      showToast(`Saved: ${description} — ₹${amount} (${category})`);
      setAmount('');
      setDescription('');
      setCategory('');
      setRecurring(false);
    } catch (err) {
      showToast('Failed to save. Try again.', 'error');
      console.error(err);
    }
    setSaving(false);
  }

  function launchPayment(payee = merchant) {
    if (!payee || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      showToast('Enter a valid amount before paying.', 'error');
      return;
    }
    const amt = Number(amount);
    const uri = buildUpiUri(payee, amt, description);
    setRecurring(false);
    setPendingPayment({ amount: amt, merchant: payee, date, uri });
    window.location.href = uri;
  }

  function confirmPayment(e) {
    e.preventDefault();
    if (!description.trim()) return;
    savePayment({ ...pendingPayment, description: description.trim(), category: category || 'Other', recurring, frequency });
  }

  return (
    <div className="panel">
      <h2>Add Expense</h2>
      {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}

      {merchant && (
        <div className="merchant-chip">
          <span className="merchant-chip-label">Paying</span>
          <span className="merchant-chip-name">{merchant.pn}</span>
          <button
            type="button"
            className="merchant-chip-x"
            onClick={() => setMerchant(null)}
            aria-label="Clear merchant"
          >×</button>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <fieldset disabled={saving || !!pendingPayment} className="expense-fields">
        <div className="field">
          <label>Date</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        </div>

        <div className="field">
          <label>Amount (₹)</label>
          <input
            type="number"
            placeholder="0"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            min="0"
            step="0.01"
          />
        </div>

        <div className="field">
          <label>What is this expense for?</label>
          <div className="input-row">
            <input
              type="text"
              placeholder="e.g. coffee, KFC, uber..."
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
            <button
              type="button"
              className="btn secondary"
              onClick={handleClassify}
              disabled={classifying || !description.trim()}
            >
              {classifying ? 'Classifying…' : 'Auto-classify'}
            </button>
          </div>
        </div>

        <div className="field">
          <label>Category</label>
          <select value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">Select category</option>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save Expense'}
        </button>
        </fieldset>
      </form>

      <button
        type="button"
        className="btn secondary scan-btn"
        disabled={!!pendingPayment || uploading}
        onClick={() => { setScanError(null); setScannerOpen(true); }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/>
          <path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>
          <rect x="7" y="7" width="10" height="10" rx="1"/>
        </svg>
        {merchant ? 'Rescan QR' : 'Scan UPI QR'}
      </button>

      <button
        type="button"
        className="btn gpay-full"
        onClick={() => launchPayment()}
        disabled={saving || !!pendingPayment || !merchant || !amount || parseFloat(amount) <= 0}
      >
        Pay with Google Pay {amount && merchant ? `₹${amount}` : ''}
      </button>

      <div className="field">
        <label htmlFor="qr-upload">{uploading ? 'Reading QR…' : 'Upload QR image'}</label>
        <input id="qr-upload" type="file" accept="image/*" disabled={uploading || scannerOpen || !!pendingPayment} onChange={handleUpload} />
      </div>
      {!scannerOpen && scanError && <p className="scan-error" role="alert">{scanError}</p>}
      {pendingPayment && !reviewOpen && <div className="payment-confirm" role="status">
        <p>QR detected: {pendingPayment.merchant.pn} · ₹{pendingPayment.amount}</p>
        <p>If Google Pay did not open, tap below on your phone with Google Pay installed.</p>
        <a className="btn primary" href={pendingPayment.uri}>Open Google Pay</a>
        <button className="btn secondary" onClick={() => setReviewOpen(true)}>I’ve returned from payment</button>
        <button className="btn secondary" onClick={() => setPendingPayment(null)}>Cancel</button>
      </div>}
      {pendingPayment && reviewOpen && <div className="scanner-overlay">
        <div className="scanner-modal" role="dialog" aria-modal="true" aria-labelledby="payment-review-title">
          <h2 id="payment-review-title">Record your payment</h2>
          <p>Only save if your ₹{pendingPayment.amount} payment to {pendingPayment.merchant.pn} succeeded.</p>
          <form onSubmit={confirmPayment}>
            <fieldset className="expense-fields" disabled={saving}>
              <div className="field">
                <label htmlFor="payment-description">What was this expense for?</label>
                <input id="payment-description" autoFocus required value={description} onChange={e => setDescription(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="payment-category">Category</label>
                <select id="payment-category" value={category || 'Other'} onChange={e => setCategory(e.target.value)}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
        <div className="field">
          <label className="recurring-check"><input type="checkbox" checked={recurring} onChange={e => setRecurring(e.target.checked)} /> Recurring expense</label>
        </div>
        {recurring && <div className="field">
          <label htmlFor="frequency">How often?</label>
          <select id="frequency" value={frequency} onChange={e => setFrequency(e.target.value)}>
            <option value="daily">Daily</option><option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option><option value="yearly">Yearly</option>
          </select>
        </div>}
              <button className="btn primary" type="submit" disabled={!description.trim() || saving}>{saving ? 'Saving…' : 'Payment succeeded — save expense'}</button>
              <button className="btn secondary" type="button" onClick={() => { setReviewOpen(false); setPendingPayment(null); }}>Not paid — cancel</button>
              {toast?.type === 'error' && <p role="alert">{toast.msg}</p>}
            </fieldset>
          </form>
        </div>
      </div>}
      {scannerOpen && (
        <div className="scanner-overlay" onClick={() => setScannerOpen(false)}>
          <div className="scanner-modal" onClick={e => e.stopPropagation()}>
            <div className="scanner-header">
              <span>Scan UPI QR</span>
              <button
                type="button"
                className="scanner-close"
                onClick={() => setScannerOpen(false)}
                aria-label="Close"
              >×</button>
            </div>
            <video ref={videoRef} className="qr-reader" muted playsInline style={{ width: '100%' }} />
            {scanError && <div className="scan-error">{scanError}</div>}
            <p className="scanner-hint">Point at any UPI QR code</p>
          </div>
        </div>
      )}
    </div>
  );
}
