import {
  collection, doc, getDocs, getDoc, setDoc, deleteDoc,
  query, orderBy, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';

function logCol(uid) { return collection(db, 'users', uid, 'log'); }
function dailyCol(uid) { return collection(db, 'users', uid, 'daily'); }
function settingsDoc(uid) { return doc(db, 'users', uid, 'settings', 'main'); }

// ── Balance ───────────────────────────────────────────────────────────────────

export async function getBalance(uid) {
  const snap = await getDoc(settingsDoc(uid));
  return snap.exists() ? (snap.data().balance ?? 0) : 0;
}

export async function setBalance(uid, balance) {
  await setDoc(settingsDoc(uid), { balance }, { merge: true });
}

// ── Log ──────────────────────────────────────────────────────────────────────

export async function getLog(uid) {
  const q = query(logCol(uid), orderBy('index'));
  const snap = await getDocs(q);
  return snap.docs.map(d => d.data());
}

export async function saveLogEntry(uid, entry) {
  await setDoc(doc(logCol(uid), String(entry.index)), entry);
}

export async function deleteLogEntry(uid, index) {
  await deleteDoc(doc(logCol(uid), String(index)));
}

export async function reindexLog(uid, entries) {
  const batch = writeBatch(db);
  // Delete all existing log docs
  const snap = await getDocs(logCol(uid));
  snap.docs.forEach(d => batch.delete(d.ref));
  // Write reindexed entries
  entries.forEach((e, i) => {
    const entry = { ...e, index: i + 1 };
    batch.set(doc(logCol(uid), String(i + 1)), entry);
  });
  await batch.commit();
  return entries.map((e, i) => ({ ...e, index: i + 1 }));
}

// ── Daily ─────────────────────────────────────────────────────────────────────

export async function getDaily(uid) {
  const q = query(dailyCol(uid), orderBy('date'));
  const snap = await getDocs(q);
  return snap.docs.map(d => d.data());
}

export async function recalcDaily(uid, log, date) {
  const total = log
    .filter(e => e.date === date)
    .reduce((sum, e) => sum + Number(e.expense), 0);

  const daily = await getDaily(uid);
  const existing = daily.find(d => d.date === date);
  const index = existing ? existing.index : (daily.reduce((m, d) => Math.max(m, d.index), 0) + 1);

  const entry = { index, date, expense: total };
  await setDoc(doc(dailyCol(uid), date), entry);
  return entry;
}
