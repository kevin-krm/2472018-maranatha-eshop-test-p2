import { expect, type Page } from '@playwright/test';

/** Kartu produk (link ke /products/:id), bukan link "Produk" di header. */
export const productCards = (page: Page) => page.locator('a[href^="/products/"]');

/**
 * Buka halaman dan tunggu sampai hidrasi client selesai
 * (ditandai oleh link Login atau tombol Logout di header setelah $effect member.refresh),
 * supaya klik tombol Svelte (onclick) benar-benar diproses.
 */
export async function open(page: Page, url: string) {
	await page.goto(url);
	const authControl = page
		.locator('header')
		.getByRole('link', { name: 'Login' })
		.or(page.locator('header').getByRole('button', { name: 'Logout' }));
	await expect(authControl).toBeVisible();
}

/** Buka produk pertama di /products lalu tambahkan ke cart. Return nama produk. */
export async function addFirstProductToCart(page: Page, qty = 1): Promise<string> {
	await open(page, '/products');
	const card = productCards(page).first();
	await card.click();

	await expect(page).toHaveURL(/\/products\/\d+$/);
	await expect(
		page
			.locator('header')
			.getByRole('link', { name: 'Login' })
			.or(page.locator('header').getByRole('button', { name: 'Logout' }))
	).toBeVisible();

	const name = (await page.locator('h1').textContent())?.trim() ?? '';
	expect(name.length).toBeGreaterThan(0);

	const badge = page.getByTestId('cart-badge');
	const prevCount = (await badge.isVisible()) ? Number((await badge.textContent())?.trim() ?? '0') : 0;

	await page.getByLabel('Jumlah').fill(String(qty));
	await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
	await expect(badge).toHaveText(String(prevCount + qty));
	return name;
}

/** Lanjut dari cart ke checkout, isi form, dan buat pesanan. Return kode order dari URL /order/:code. */
export async function checkout(page: Page): Promise<string> {
	await page.getByRole('link', { name: /Cart/ }).click();
	await expect(page).toHaveURL('/cart');
	await page.getByRole('link', { name: 'Lanjut ke Checkout' }).click();
	await expect(page).toHaveURL('/checkout');

	await page.getByLabel('Nama').fill('Budi Santoso');
	await page.getByLabel('Email').fill('budi@example.com');
	await page.getByLabel('Telepon').fill('081234567890');
	await page.getByLabel('Alamat Pengiriman').fill('Jl. Surya Sumantri No. 65, Bandung');
	await page.getByRole('button', { name: 'Buat Pesanan' }).click();

	await expect(page).toHaveURL(/\/order\/ORD-[A-Z0-9]{8}$/);
	return page.url().split('/').pop()!;
}
