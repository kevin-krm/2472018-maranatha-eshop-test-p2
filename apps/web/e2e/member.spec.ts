import { expect, test } from '@playwright/test';

test.describe('Member auth', () => {
	test('register -> logout -> login -> logout', async ({ page }) => {
		const uniqueEmail = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
		const memberName = 'Member E2E';

		await page.goto('/register');
		await expect(page.locator('header').getByRole('link', { name: 'Login' })).toBeVisible();

		await page.getByLabel('Nama').fill(memberName);
		await page.getByLabel('Email').fill(uniqueEmail);
		await page.getByLabel('Password (min. 6 karakter)').fill('rahasia123');
		await page.getByRole('button', { name: 'Daftar' }).click();

		await expect(page).toHaveURL('/');
		await expect(page.locator('header').getByText(memberName)).toBeVisible();
		await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();

		// Logout
		await page.getByRole('button', { name: 'Logout' }).click();
		await expect(page.locator('header').getByRole('link', { name: 'Login' })).toBeVisible();
		await expect(page.locator('header').getByText(memberName)).not.toBeVisible();

		// Login ulang dengan akun yang baru didaftarkan
		await page.locator('header').getByRole('link', { name: 'Login' }).click();
		await expect(page).toHaveURL('/login');

		await page.getByLabel('Email').fill(uniqueEmail);
		await page.getByLabel('Password').fill('rahasia123');
		await page.getByRole('button', { name: 'Login' }).click();

		await expect(page).toHaveURL('/');
		await expect(page.locator('header').getByText(memberName)).toBeVisible();
		await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();

		// Logout lagi
		await page.getByRole('button', { name: 'Logout' }).click();
		await expect(page.locator('header').getByRole('link', { name: 'Login' })).toBeVisible();
	});

	test('login dengan password salah menampilkan pesan error', async ({ page }) => {
		await page.goto('/login');
		await expect(page.locator('header').getByRole('link', { name: 'Login' })).toBeVisible();

		await page.getByLabel('Email').fill('demo@maranatha.dev');
		await page.getByLabel('Password').fill('password-salah');
		await page.getByRole('button', { name: 'Login' }).click();

		await expect(page.getByText('Email atau password salah.')).toBeVisible();
		await expect(page).toHaveURL('/login');
	});

	test('register dengan email yang sudah terpakai menampilkan pesan error', async ({ page }) => {
		await page.goto('/register');
		await expect(page.locator('header').getByRole('link', { name: 'Login' })).toBeVisible();

		await page.getByLabel('Nama').fill('Duplikat Demo');
		await page.getByLabel('Email').fill('demo@maranatha.dev');
		await page.getByLabel('Password (min. 6 karakter)').fill('rahasia123');
		await page.getByRole('button', { name: 'Daftar' }).click();

		await expect(page.getByText('Email sudah terdaftar.')).toBeVisible();
		await expect(page).toHaveURL('/register');
	});
});
