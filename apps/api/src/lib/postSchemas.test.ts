import { describe, expect, it } from 'vitest';
import { createPostSchema } from './postSchemas';

const schema = createPostSchema('demo-cloud');
const valid = {
  caption: 'Recoil pattern, round 3',
  mediaUrl: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/evidence-feed/a.png',
};

describe('createPostSchema', () => {
  it('accepts a caption and a CDN URL of our own cloud', () => {
    expect(schema.parse(valid)).toEqual(valid);
  });

  it('trims the caption and accepts 500 characters', () => {
    expect(schema.parse({ ...valid, caption: `  ${'a'.repeat(500)}  ` }).caption).toHaveLength(500);
  });

  it('drops unknown keys such as a spoofed author', () => {
    expect(schema.parse({ ...valid, authorUid: 'someone-else', username: 'admin' })).toEqual(valid);
  });

  it.each([
    ['an empty caption', { ...valid, caption: '' }],
    ['a blank caption', { ...valid, caption: '   ' }],
    ['a 501 character caption', { ...valid, caption: 'a'.repeat(501) }],
    ['a missing caption', { mediaUrl: valid.mediaUrl }],
    ['text that is not a URL', { ...valid, mediaUrl: 'not a url' }],
    ['another host', { ...valid, mediaUrl: 'https://evil.example/demo-cloud/a.png' }],
    ['a look-alike host', { ...valid, mediaUrl: 'https://res.cloudinary.com.evil.example/demo-cloud/a.png' }],
    ['another cloud', { ...valid, mediaUrl: 'https://res.cloudinary.com/other-cloud/a.png' }],
    ['a cloud name that only shares a prefix', { ...valid, mediaUrl: 'https://res.cloudinary.com/demo-cloud2/a.png' }],
    ['dot segments that escape our cloud', { ...valid, mediaUrl: 'https://res.cloudinary.com/demo-cloud/../other-cloud/a.png' }],
    ['plain http', { ...valid, mediaUrl: valid.mediaUrl.replace('https:', 'http:') }],
    ['a javascript: URL', { ...valid, mediaUrl: 'javascript:void(0)' }],
  ])('rejects %s', (_case, input) => {
    expect(schema.safeParse(input).success).toBe(false);
  });
});
