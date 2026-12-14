import { expect, mockPosts, POSTS, test } from './fixtures';

test('shows the posts with named toggle buttons', async ({ page }) => {
  await mockPosts(page, POSTS);
  await page.goto('/');

  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toMatchAriaSnapshot(`
    - article:
      - heading "spray_control" [level=3]
      - time: Dec 11, 2026, 8:30 AM
      - 'img "Sample evidence: spray pattern at 50 m"'
      - paragraph: "Sample evidence: spray pattern at 50 m"
      - button "Like post by spray_control"
      - button "Verify post by spray_control"
  `);

  for (const name of ['Like post by spray_control', 'Verify post by spray_control']) {
    const button = page.getByRole('button', { name });
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await button.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
  }
});

test('recovers from an API failure with "Try again"', async ({ page }) => {
  await mockPosts(page, { error: 'Internal Server Error' }, 500);
  await page.goto('/');
  await expect(page.getByRole('alert')).toHaveText('Internal Server Error');

  await mockPosts(page, POSTS);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
