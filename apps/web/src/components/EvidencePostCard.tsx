import { useState } from 'react';
import type { Post } from '../types/post';
import styles from './EvidencePostCard.module.css';

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

interface EvidencePostCardProps {
  post: Post;
  /** Lazy loading is only for images below the fold. */
  lazyImage: boolean;
}

export function EvidencePostCard({ post, lazyImage }: EvidencePostCardProps) {
  // Local only: neither state is persisted.
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <h3>{post.username}</h3>
        <time dateTime={post.createdAt}>{dateFormat.format(new Date(post.createdAt))}</time>
      </header>
      <img
        className={styles.image}
        src={post.mediaUrl}
        alt={post.caption}
        width={640}
        height={400}
        loading={lazyImage ? 'lazy' : 'eager'}
      />
      <p className={styles.caption}>{post.caption}</p>
      <div className={styles.actions}>
        {/* The label stays the same; aria-pressed carries the state. */}
        <button
          type="button"
          className={styles.like}
          aria-pressed={liked}
          aria-label={`Like post by ${post.username}`}
          onClick={() => setLiked((prev) => !prev)}
        >
          Like
        </button>
        <button
          type="button"
          className={styles.verify}
          aria-pressed={verified}
          aria-label={`Verify post by ${post.username}`}
          onClick={() => setVerified((prev) => !prev)}
        >
          Verify
        </button>
      </div>
    </article>
  );
}
