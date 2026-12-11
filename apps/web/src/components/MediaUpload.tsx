import { useId, useState, type FormEvent } from 'react';
import { ApiError, createPost } from '../lib/api';
import { ALLOWED_IMAGE_TYPES, UploadSchema } from '../lib/schemas';
import { Field } from './Field';
import styles from './MediaUpload.module.css';

function toErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 'The upload took too long. Please try again.';
  }
  return 'Could not share the post. Check your connection, then try again.';
}

export function MediaUpload() {
  const titleId = useId();
  const [file, setFile] = useState<File>();
  const [caption, setCaption] = useState('');
  const [captionTouched, setCaptionTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [request, setRequest] = useState<
    { status: 'idle' | 'pending' | 'success' } | { status: 'error'; message: string }
  >({ status: 'idle' });

  const pending = request.status === 'pending';
  const result = UploadSchema.safeParse({ file, caption });
  const issues = result.error?.issues ?? [];
  const errorFor = (name: 'file' | 'caption') => issues.find(({ path }) => path[0] === name)?.message;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);

    const form = event.currentTarget;
    if (!result.success) {
      const input = form.elements.namedItem(String(issues[0]?.path[0]));
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }

    setRequest({ status: 'pending' });
    try {
      await createPost(result.data);
    } catch (error) {
      setRequest({ status: 'error', message: toErrorMessage(error) });
      return;
    }
    // A file input is uncontrolled, so only a native reset clears it.
    form.reset();
    setFile(undefined);
    setCaption('');
    setCaptionTouched(false);
    setSubmitted(false);
    setRequest({ status: 'success' });
  }

  return (
    <form className={styles.form} aria-labelledby={titleId} onSubmit={handleSubmit} noValidate>
      <h2 id={titleId}>Share evidence</h2>
      <Field
        label="Image (JPEG, PNG or WebP, up to 5 MB)"
        type="file"
        name="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        onChange={(event) => setFile(event.target.files?.[0])}
        error={submitted || file ? errorFor('file') : undefined}
      />
      <Field
        label="Caption"
        type="text"
        name="caption"
        autoComplete="off"
        value={caption}
        onChange={(event) => setCaption(event.target.value)}
        onBlur={() => setCaptionTouched(true)}
        error={submitted || captionTouched ? errorFor('caption') : undefined}
      />
      {request.status === 'error' && (
        <p role="alert" className={styles.error}>
          {request.message}
        </p>
      )}
      <button type="submit" className="button-primary" aria-disabled={pending}>
        {pending ? 'Sharing…' : 'Share'}
      </button>
      <p role="status" className={styles.status}>
        {request.status === 'success' && 'Your post was shared.'}
      </p>
    </form>
  );
}
