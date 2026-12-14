import { expect, test as base, type Page } from '@playwright/test';

/** The same shape as toPostDTO in apps/api. */
export const POSTS = [
  {
    _id: 'post-2',
    authorUid: 'uid-2',
    username: 'spray_control',
    caption: 'Sample evidence: spray pattern at 50 m',
    mediaUrl: 'https://res.cloudinary.com/e2e/image/upload/spray.png',
    createdAt: '2026-12-11T08:30:00.000Z',
  },
  {
    _id: 'post-1',
    authorUid: 'uid-1',
    username: 'recoil_fan',
    caption: 'Sample evidence: recoil chart, round 3',
    mediaUrl: 'https://res.cloudinary.com/e2e/image/upload/recoil.png',
    createdAt: '2026-12-11T08:00:00.000Z',
  },
];

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** Answers GET /api/v2/posts. Call it before page.goto(). */
export async function mockPosts(page: Page, body: unknown, status = 200) {
  await page.route('**/api/v2/posts', (route) =>
    route.fulfill({ status, json: body, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
}

/** Every page runs offline: known services are mocked, and any other external request fails the test. */
export const test = base.extend<{ mockedNetwork: void }>({
  mockedNetwork: [
    async ({ page, baseURL }, use) => {
      const unexpected: string[] = [];

      // Routes registered later win, so a test's own mocks take precedence over this catch-all.
      await page.route(
        (url) => url.origin !== baseURL,
        async (route) => {
          unexpected.push(`${route.request().method()} ${route.request().url()}`);
          await route.abort();
        },
      );
      await page.route('https://res.cloudinary.com/**', (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));

      // A Pusher server that accepts the connection and never sends an event.
      await page.routeWebSocket(/pusher\.com/, (socket) => {
        const send = (event: string, data: object, channel?: string) =>
          socket.send(JSON.stringify({ event, channel, data: JSON.stringify(data) }));
        socket.onMessage((message) => {
          if (String(message).includes('pusher:subscribe')) send('pusher_internal:subscription_succeeded', {}, 'posts');
        });
        send('pusher:connection_established', { socket_id: '1.1', activity_timeout: 120 });
      });

      await use();
      expect(unexpected, 'external requests that are not mocked').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
