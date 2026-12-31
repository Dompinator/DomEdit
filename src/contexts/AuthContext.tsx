import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

export interface UserProfile {
  uid: string;
  username: string;
  bio: string;
  photoURL: string;
  email: string;
  isPremium: boolean;
  role: 'user' | 'admin';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

// Validation helpers synced verbatim with firebase-blueprint.json
export const USERNAME_PATTERN = /^[a-zA-Z0-9_.\- ]+$/;
export const USERNAME_MIN = 2;
export const USERNAME_MAX = 32;
export const BIO_MAX = 280;
export const PHOTO_URL_MAX = 12000;

export function sanitizeUsername(raw: string, fallback = 'Creator'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_.\- ]/g, '').trim().slice(0, USERNAME_MAX);
  return cleaned.length >= USERNAME_MIN ? cleaned : fallback;
}

function sanitizeBio(raw: string): string {
  return raw.trim().slice(0, BIO_MAX);
}

function sanitizePhotoUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > PHOTO_URL_MAX) {
    throw new Error('Profile picture is too large. Please pick a smaller image or URL.');
  }
  if (
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('http://') &&
    !trimmed.startsWith('data:image/') &&
    !trimmed.startsWith('./') &&
    !trimmed.startsWith('/')
  ) {
    throw new Error('Profile picture must be a valid image URL or uploaded image.');
  }
  return trimmed;
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet. Please continue with Google, or enable Email/Password in Firebase Console > Authentication > Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  isAdmin: boolean;
  isPremium: boolean;
  needsVerification: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, username: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateMyProfile: (updates: { username: string; bio: string; photoURL: string }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  listAllAccounts: () => Promise<UserProfile[]>;
  setUserPremiumStatus: (target: UserProfile, nextPremium: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );
  const isPremium = Boolean(isAdmin || profile?.isPremium);
  const needsVerification = Boolean(user && !user.emailVerified);

  const ensureProfile = useCallback(async (firebaseUser: User, preferredName?: string) => {
    if (!firebaseUser.emailVerified || !firebaseUser.email) {
      setProfile(null);
      return;
    }

    setProfileLoading(true);
    const userPath = `users/${firebaseUser.uid}`;
    try {
      const ref = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        return;
      }

      const isDompinator =
        firebaseUser.emailVerified && firebaseUser.email.toLowerCase() === ADMIN_EMAIL;
      const defaultUsername = sanitizeUsername(
        preferredName ||
          firebaseUser.displayName ||
          firebaseUser.email.split('@')[0] ||
          'Creator',
        'Creator'
      );
      const rawPhoto = firebaseUser.photoURL ?? '';
      const safePhoto = rawPhoto.length <= PHOTO_URL_MAX ? rawPhoto : '';

      const newProfilePayload = {
        uid: firebaseUser.uid,
        username: isDompinator ? sanitizeUsername(preferredName || 'Dompinator', 'Dompinator') : defaultUsername,
        bio: isDompinator ? 'Founder of DomEdit.' : '',
        photoURL: safePhoto,
        email: firebaseUser.email,
        isPremium: isDompinator,
        role: isDompinator ? 'admin' : 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(ref, newProfilePayload);
      const createdSnap = await getDoc(ref);
      if (createdSnap.exists()) {
        setProfile(createdSnap.data() as UserProfile);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        try {
          await ensureProfile(nextUser);
        } catch (err) {
          console.error('Failed to initialize user profile:', err);
          setAuthError('Could not load your profile. Please refresh and try again.');
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensureProfile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.emailVerified) {
        await ensureProfile(cred.user);
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    }
  }, [ensureProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        await ensureProfile(cred.user);
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    }
  }, [ensureProfile]);

  const signUpWithEmail = useCallback(async (email: string, password: string, username: string) => {
    setAuthError(null);
    const safeName = sanitizeUsername(username, '');
    if (safeName.length < USERNAME_MIN) {
      setAuthError('Username must be 2–32 characters (letters, numbers, spaces, . _ -).');
      return;
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: safeName }).catch(() => {});
      await sendEmailVerification(cred.user).catch(() => {});
      if (cred.user.emailVerified) {
        await ensureProfile(cred.user, safeName);
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    }
  }, [ensureProfile]);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      setAuthError(mapAuthError(err));
    }
  }, []);

  const refreshVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    if (refreshed.emailVerified) {
      setUser({ ...refreshed } as User);
      await ensureProfile(refreshed);
    } else {
      setAuthError('Email is not verified yet. Please click the link we sent you.');
    }
  }, [ensureProfile]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setProfile(null);
  }, []);

  const updateMyProfile = useCallback(
    async (updates: { username: string; bio: string; photoURL: string }) => {
      const current = auth.currentUser;
      if (!current || !profile) throw new Error('Not signed in.');
      const trimmedUser = updates.username.trim();
      if (
        trimmedUser.length < USERNAME_MIN ||
        trimmedUser.length > USERNAME_MAX ||
        !USERNAME_PATTERN.test(trimmedUser)
      ) {
        throw new Error('Username must be 2–32 characters (letters, numbers, spaces, . _ -).');
      }
      const cleanBio = sanitizeBio(updates.bio);
      const cleanPhoto = sanitizePhotoUrl(updates.photoURL);

      const userPath = `users/${current.uid}`;
      try {
        const ref = doc(db, 'users', current.uid);
        await updateDoc(ref, {
          username: trimmedUser,
          bio: cleanBio,
          photoURL: cleanPhoto,
          updatedAt: serverTimestamp(),
        });
        const snap = await getDoc(ref);
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [profile]
  );

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return;
    await ensureProfile(auth.currentUser);
  }, [ensureProfile]);

  const listAllAccounts = useCallback(async (): Promise<UserProfile[]> => {
    if (!isAdmin) return [];
    const path = 'users';
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as UserProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, [isAdmin]);

  const setUserPremiumStatus = useCallback(
    async (target: UserProfile, nextPremium: boolean) => {
      if (!isAdmin) throw new Error('Only Dompinator can change Premium status.');
      const path = `users/${target.uid}`;
      try {
        const ref = doc(db, 'users', target.uid);
        await updateDoc(ref, {
          isPremium: Boolean(nextPremium),
          role: target.role,
          updatedAt: serverTimestamp(),
        });
        if (auth.currentUser?.uid === target.uid) {
          setProfile((prev) => (prev ? { ...prev, isPremium: Boolean(nextPremium) } : prev));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isAdmin]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        profileLoading,
        isAdmin,
        isPremium,
        needsVerification,
        authError,
        clearAuthError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendVerification,
        refreshVerification,
        signOutUser,
        updateMyProfile,
        refreshProfile,
        listAllAccounts,
        setUserPremiumStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
