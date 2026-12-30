import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const initAdminApp = (): App | null => {
  const existing = getApps()[0];
  if (existing) {
    return existing;
  }

  try {
    const initialized = initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // Handle the private key format (replace escaped newlines)
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      }),
    });
    console.log('Firebase Admin initialized successfully');
    return initialized;
  } catch (error) {
    console.error('Firebase Admin initialization error:', error);
    return null;
  }
};

const app = initAdminApp();

export const adminAuth = app ? getAuth(app) : null;
export const adminDB = app ? getFirestore(app) : null;
export default app; 