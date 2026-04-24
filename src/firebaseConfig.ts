import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, setPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { appConfig } from './config/appConfig';

const firebaseEnv = import.meta.env;

const firebaseConfig = {
  apiKey:
    firebaseEnv.VITE_FIREBASE_API_KEY || firebaseEnv.VITE_VITE_FIREBASE_API_KEY,
  authDomain: firebaseEnv.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: firebaseEnv.VITE_FIREBASE_PROJECT_ID,
  storageBucket: firebaseEnv.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: firebaseEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: firebaseEnv.VITE_FIREBASE_APP_ID,
  measurementId: firebaseEnv.VITE_FIREBASE_MEASUREMENT_ID,
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

setPersistence(auth, browserLocalPersistence);

export const db = getFirestore(firebaseApp);
export const firebaseAppAdmin = initializeApp(
  firebaseConfig,
  appConfig.auth.adminAppName
);
export const authAdmin = getAuth(firebaseAppAdmin);
