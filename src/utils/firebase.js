import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBahjExlo7b1tJDT6ROcjPrWHydRTqm66c",
  authDomain: "expense-45e08.firebaseapp.com",
  projectId: "expense-45e08",
  storageBucket: "expense-45e08.firebasestorage.app",
  messagingSenderId: "622933254843",
  appId: "1:622933254843:web:b4c914a6d80aa9864fff9e",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
export const db = getFirestore(app);
