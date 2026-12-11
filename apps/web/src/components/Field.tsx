import { useId, type ComponentProps } from 'react';
import styles from './Field.module.css';

interface FieldProps extends ComponentProps<'input'> {
  label: string;
  error: string | undefined;
}

/** A labelled input with its validation message. */
export function Field({ label, error, ...inputProps }: FieldProps) {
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
