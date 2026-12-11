import { useEffect, useState } from 'react';
import { ApiError, fetchPosts } from '../lib/api';
import type { Post } from '../types/post';

type PostsState =
  | { status: 'loading'; data: Post[]; error: null }
  | { status: 'success'; data: Post[]; error: null }
  | { status: 'error'; data: Post[]; error: string };

const LOADING: PostsState = { status: 'loading', data: [], error: null };

/** Fetches the list once per mount; later posts arrive through usePusherDelta. */
export function usePosts() {
  const [state, setState] = useState<PostsState>(LOADING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchPosts(controller.signal)
      .then((data) => setState({ status: 'success', data, error: null }))
      .catch((error: unknown) => {
        // Aborted by the cleanup below: not an error for the user.
        if (controller.signal.aborted) return;
        const message = error instanceof ApiError ? error.message : 'Could not load the posts.';
        setState({ status: 'error', data: [], error: message });
      });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setState(LOADING);
    setAttempt((prev) => prev + 1);
  }

  return { ...state, retry };
}
