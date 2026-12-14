import { expect, mockPosts, test } from './fixtures';

test.beforeEach(async ({ page }) => {
  await mockPosts(page, []);
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('dialog', { name: 'Sign in' })).toBeVisible();
});

test('shows validation errors and focuses the first invalid field', async ({ page }) => {
  const dialog = page.getByRole('dialog');
  const email = dialog.getByLabel('Email');
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();

  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toHaveAccessibleDescription('Enter a valid email address');
  await expect(dialog.getByLabel('Password')).toHaveAccessibleDescription('Enter your password');
});

test('closes with Escape, returns focus to the trigger and forgets the input', async ({ page }) => {
  const trigger = page.getByRole('banner').getByRole('button', { name: 'Sign in' });
  await page.getByLabel('Email').fill('fan@example.com');
  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
  await expect(page.getByLabel('Email')).toHaveValue('');
});

// Regression: AI_FAILURE_AUDIT.md #01. The `close` event arrives after the dialog has closed in the DOM,
// and a click in that gap used to be lost. The observer clicks exactly then.
test('reopens when the trigger is clicked before the close event arrives', async ({ page }) => {
  await page.evaluate(() => {
    const dialog = document.querySelector('dialog');
    const trigger = document.querySelector<HTMLButtonElement>('header button');
    if (!dialog || !trigger) throw new Error('Dialog or trigger missing');
    new MutationObserver((_records, observer) => {
      if (dialog.open) return;
      observer.disconnect();
      trigger.click();
    }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  });
  await page.keyboard.press('Escape');

  const email = page.getByRole('dialog').getByLabel('Email');
  await email.fill('fan@example.com');
  await expect(email).toHaveValue('fan@example.com');
});
