import type { Post } from '../types/post';

/** State updater for one live post: a repeated `_id` returns the same array, so React skips the render. */
export function addPost(prev: Post[], post: Post): Post[] {
  return prev.some(({ _id }) => _id === post._id) ? prev : [post, ...prev];
}

/** Fetched and live posts as one list: unique by `_id`, newest first. */
export function mergePosts(initial: readonly Post[], live: readonly Post[]): Post[] {
  const byId = new Map([...live, ...initial].map((post) => [post._id, post]));
  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
