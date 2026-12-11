import { useState } from 'react';
import { AuthDialog } from './components/AuthDialog';
import { MediaUpload } from './components/MediaUpload';
import { PostStream } from './components/PostStream';
import { useAuth } from './context/AuthProvider';
import styles from './App.module.css';

export function App() {
  const { state, signOut } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const signedIn = state.status === 'signedIn';

  return (
    <>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <header className={styles.header}>
        <h1>Evidence Feed</h1>
        <div className={styles.account}>
          {state.status === 'loading' && <p>Checking session…</p>}
          {signedIn && <p>{state.user.username}</p>}
          {/* One button for both states, so the dialog's trigger still exists when focus returns to it. */}
          {state.status !== 'loading' && (
            <button type="button" onClick={() => (signedIn ? void signOut() : setDialogOpen(true))}>
              {signedIn ? 'Sign out' : 'Sign in'}
            </button>
          )}
        </div>
      </header>
      <main id="main" className={styles.main} tabIndex={-1}>
        {signedIn && <MediaUpload />}
        <PostStream />
      </main>
      <AuthDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </>
  );
}
