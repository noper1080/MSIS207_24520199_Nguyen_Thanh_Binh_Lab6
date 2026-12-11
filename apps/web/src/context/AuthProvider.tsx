import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import type { LoginInput, RegisterInput } from '../lib/schemas';

export interface AuthUser {
  uid: string;
  username: string;
  email: string | null;
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: AuthUser };

interface AuthContextValue {
  state: AuthState;
  signIn: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Firebase mutates its User object in place, so React state holds a plain snapshot instead.
function toAuthState(user: User | null): AuthState {
  if (!user) return { status: 'signedOut' };
  const username = user.displayName || user.email?.split('@')[0] || 'Anonymous';
  return { status: 'signedIn', user: { uid: user.uid, username, email: user.email } };
}

async function signIn({ email, password }: LoginInput) {
  await signInWithEmailAndPassword(auth, email, password);
}

async function signOut() {
  await firebaseSignOut(auth);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  // The only auth subscription in the app. It never depends on form values.
  useEffect(() => onAuthStateChanged(auth, (user) => setState(toAuthState(user))), []);

  async function register({ username, email, password }: RegisterInput) {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName: username });
    // Re-issue the ID token so its `name` claim carries the new username.
    await user.getIdToken(true);
    // onAuthStateChanged fired before updateProfile and will not fire again for it.
    setState(toAuthState(user));
  }

  return <AuthContext value={{ state, signIn, register, signOut }}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
