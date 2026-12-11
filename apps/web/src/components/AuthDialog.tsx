import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent } from 'react';
import { FirebaseError } from 'firebase/app';
import { useAuth } from '../context/AuthProvider';
import { LoginSchema, RegisterSchema } from '../lib/schemas';
import styles from './AuthDialog.module.css';

type Mode = 'signIn' | 'register';
type FieldName = 'username' | 'email' | 'password';

const TITLES: Record<Mode, string> = { signIn: 'Sign in', register: 'Create account' };

function toErrorMessage(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in instead.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment, then try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection, then try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

interface FieldProps extends ComponentProps<'input'> {
  label: string;
  error: string | undefined;
}

function Field({ label, error, ...inputProps }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        {...inputProps}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {/* Always rendered: the reserved line keeps buttons from moving under the pointer on blur. */}
      <p id={errorId} role="alert" className={styles.fieldError}>
        {error}
      </p>
    </div>
  );
}

function AuthForm({ titleId, onClose }: { titleId: string; onClose: () => void }) {
  const { signIn, register } = useAuth();
  const [mode, setMode] = useState<Mode>('signIn');
  const [values, setValues] = useState({ username: '', email: '', password: '' });
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Validation is derived from the current values on every render, never mirrored in state.
  const result = (mode === 'register' ? RegisterSchema : LoginSchema).safeParse(values);
  const issues = result.error?.issues ?? [];

  function fieldProps(name: FieldName) {
    const issue = issues.find(({ path }) => path[0] === name);
    return {
      name,
      value: values[name],
      error: submitted || touched[name] ? issue?.message : undefined,
      onChange: (event: { target: { value: string } }) => {
        const { value } = event.target;
        setValues((prev) => ({ ...prev, [name]: value }));
      },
      onBlur: () => setTouched((prev) => ({ ...prev, [name]: true })),
    };
  }

  function switchMode() {
    setMode(mode === 'signIn' ? 'register' : 'signIn');
    setTouched({});
    setSubmitted(false);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);

    const firstIssue = issues[0];
    if (firstIssue) {
      const input = event.currentTarget.elements.namedItem(String(firstIssue.path[0]));
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }

    setPending(true);
    setFormError(null);
    try {
      await (mode === 'register' ? register(values) : signIn(values));
      onClose();
    } catch (error) {
      setFormError(toErrorMessage(error));
      setPending(false);
    }
  }

  return (
    // noValidate: the Zod messages replace the browser's own validation bubbles.
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h2 id={titleId}>{TITLES[mode]}</h2>
      {mode === 'register' && (
        <Field label="Username" type="text" autoComplete="username" {...fieldProps('username')} />
      )}
      <Field label="Email" type="email" autoComplete="email" {...fieldProps('email')} />
      <Field
        label="Password"
        type="password"
        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        {...fieldProps('password')}
      />
      {formError && (
        <p role="alert" className={styles.formError}>
          {formError}
        </p>
      )}
      {/* aria-disabled keeps keyboard focus on the button while the request is pending. */}
      <button type="submit" className="button-primary" aria-disabled={pending}>
        {pending ? 'Please wait…' : TITLES[mode]}
      </button>
      <button type="button" onClick={switchMode} disabled={pending}>
        {mode === 'signIn' ? 'Need an account? Register' : 'Have an account? Sign in'}
      </button>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </form>
  );
}

export function AuthDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // <dialog> is an external DOM system: showModal()/close() have no declarative equivalent.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      // Escape goes through React state first, so `open` never lags behind the DOM.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // The close event is asynchronous: ignore a late one if the dialog was already reopened.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
    >
      {/* Unmounting the form on close resets all of its state. */}
      {open && <AuthForm titleId={titleId} onClose={onClose} />}
    </dialog>
  );
}
