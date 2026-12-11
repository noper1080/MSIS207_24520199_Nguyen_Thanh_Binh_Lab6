import { useEffect, useState } from 'react';
import Pusher from 'pusher-js';
import { env } from '../lib/env';
import { addPost, mergePosts } from '../lib/mergePosts';
import { PostSchema, type Post } from '../types/post';

/** Adds posts pushed by the server to the fetched list, without refetching it. */
export function usePusherDelta(initialPosts: Post[]): Post[] {
  const [livePosts, setLivePosts] = useState<Post[]>([]);

  // One connection per mount. The functional updater avoids a stale closure, so there are no deps.
  useEffect(() => {
    const pusher = new Pusher(env.VITE_PUSHER_KEY, { cluster: env.VITE_PUSHER_CLUSTER });
    const channel = pusher.subscribe('posts');
    channel.bind('inserted', (raw: unknown) => {
      const result = PostSchema.safeParse(raw);
      if (result.success) {
        setLivePosts((prev) => addPost(prev, result.data));
      } else if (import.meta.env.DEV) {
        console.warn('Dropped an invalid post event', result.error.issues);
      }
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe('posts');
      pusher.disconnect();
    };
  }, []);

  // Derived on every render, so posts that finish loading later are never lost.
  return mergePosts(initialPosts, livePosts);
}
