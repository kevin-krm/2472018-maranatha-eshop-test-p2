import { expect, test } from '@playwright/test';

test.describe('Cart & persistensi localStorage', () => {
	test('tambah ke cart -> badge bertambah -> qty tersimpan setelah reload', async ({ page }) => {
		await page.goto('/products');
		await page.locator('a[href^="/products/"]').first().click();

		// Tunggu hidrasi client selesai (nav Login muncul setelah $effect member.refresh)
		await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();

		const productName = (await page.locator('h1').textContent())?.trim() ?? '';
		expect(productName.length).toBeGreaterThan(0);

		const badge = page.getByTestId('cart-badge');
		await expect(badge).not.toBeVisible();

		await page.getByLabel('Jumlah').fill('2');
		await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
		await expect(badge).toHaveText('2');

		await page.getByLabel('Jumlah').fill('1');
		await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
		await expect(badge).toHaveText('3');

		// Reload halaman: qty tetap tersimpan via localStorage
		await page.reload();
		await expect(badge).toHaveText('3');

		await page.getByRole('link', { name: /Cart/ }).click();
		await expect(page).toHaveURL('/cart');
		await expect(page.getByText(productName)).toBeVisible();
		await expect(page.locator('input[type="number"]').first()).toHaveValue('3');
	});

	test('ubah qty dan hapus item di /cart tersimpan setelah reload', async ({ page }) => {
		await page.goto('/products');
		await page.locator('a[href^="/products/"]').first().click();
		await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();

		await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
		await expect(page.getByTestId('cart-badge')).toHaveText('1');

		await page.getByRole('link', { name: /Cart/ }).click();
		await expect(page).toHaveURL('/cart');

		const qtyInput = page.locator('input[type="number"]').first();
		await qtyInput.fill('2');
		await qtyInput.dispatchEvent('change');
		await expect(page.getByTestId('cart-badge')).toHaveText('2');

		await page.reload();
		await expect(page.getByTestId('cart-badge')).toHaveText('2');
		await expect(page.locator('input[type="number"]').first()).toHaveValue('2');

		await page.getByRole('button', { name: 'Hapus' }).first().click();
		await expect(page.getByText('Cart kosong.')).toBeVisible();
		await expect(page.getByTestId('cart-badge')).not.toBeVisible();
	});
});
