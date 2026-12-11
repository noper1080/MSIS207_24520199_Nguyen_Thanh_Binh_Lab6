import { useId } from 'react';
import { usePosts } from '../hooks/usePosts';
import { usePusherDelta } from '../hooks/usePusherDelta';
import { EvidencePostCard } from './EvidencePostCard';
import styles from './PostStream.module.css';

export function PostStream() {
  const titleId = useId();
  const { status, data, error, retry } = usePosts();
  const posts = usePusherDelta(data);

  return (
    <section className={styles.stream} aria-labelledby={titleId}>
      <h2 id={titleId}>Latest evidence</h2>
      {status === 'loading' && <p role="status">Loading posts…</p>}
      {status === 'error' && (
        <div className={styles.error}>
          <p role="alert">{error}</p>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}
      {status === 'success' && posts.length === 0 && <p>No posts yet.</p>}
      {posts.map((post, index) => (
        <EvidencePostCard key={post._id} post={post} lazyImage={index > 0} />
      ))}
    </section>
  );
}
