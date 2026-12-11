import { describe, expect, it } from 'vitest';
import { PostSchema, type Post } from '../types/post';
import { addPost, mergePosts } from './mergePosts';

/** A sample post created at the given minute. */
const post = (id: string, minute: number): Post => ({
  _id: id,
  authorUid: 'uid-1',
  username: 'recoil_fan',
  caption: `Sample evidence ${id}`,
  mediaUrl: `https://res.cloudinary.com/demo/image/upload/${id}.png`,
  createdAt: new Date(Date.UTC(2026, 11, 11, 8, minute)).toISOString(),
});
const ids = (posts: Post[]) => posts.map(({ _id }) => _id);

const a = post('a', 1);
const b = post('b', 2);
const c = post('c', 3);

describe('addPost', () => {
  it('puts a new post first', () => {
    expect(ids(addPost([a], b))).toEqual(['b', 'a']);
  });

  it('returns the same array for a duplicate _id, so React skips the render', () => {
    const prev = [b, a];
    expect(addPost(prev, { ...a })).toBe(prev);
  });
});

describe('mergePosts', () => {
  it('shows live posts before the initial list has loaded', () => {
    expect(ids(mergePosts([], [b, a]))).toEqual(['b', 'a']);
  });

  it('returns the initial list when nothing is live', () => {
    expect(ids(mergePosts([b, a], []))).toEqual(['b', 'a']);
  });

  it('keeps one copy of a post that is both fetched and live', () => {
    expect(ids(mergePosts([c, b, a], [c]))).toEqual(['c', 'b', 'a']);
  });

  it('sorts newest first when events arrive out of order', () => {
    expect(ids(mergePosts([a], [b, c]))).toEqual(['c', 'b', 'a']);
  });

  it('does not mutate its inputs', () => {
    const initial = Object.freeze([a]);
    const live = Object.freeze([b, c]);
    expect(() => mergePosts(initial, live)).not.toThrow();
  });
});

describe('PostSchema', () => {
  it('accepts the shape sent by the API', () => {
    expect(PostSchema.parse(a)).toEqual(a);
  });

  it.each([
    ['a missing _id', { ...a, _id: undefined }],
    ['a media value that is not a URL', { ...a, mediaUrl: 'a.png' }],
    ['a date that is not ISO', { ...a, createdAt: 'yesterday' }],
    ['a string payload', 'hello'],
  ])('rejects %s', (_case, input) => {
    expect(PostSchema.safeParse(input).success).toBe(false);
  });
});
