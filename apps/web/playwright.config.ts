import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const webDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(webDir, '../..');

function parseEnvFile(filePath: string): Record<string, string> {
	if (!fs.existsSync(filePath)) return {};
	const out: Record<string, string> = {};
	const content = fs.readFileSync(filePath, 'utf8');
	for (const rawLine of content.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith('#')) continue;
		const eqIdx = line.indexOf('=');
		if (eqIdx <= 0) continue;
		const key = line.slice(0, eqIdx).trim();
		let val = line.slice(eqIdx + 1).trim();
		if (
			(val.startsWith('"') && val.endsWith('"')) ||
			(val.startsWith("'") && val.endsWith("'"))
		) {
			val = val.slice(1, -1);
		}
		out[key] = val;
	}
	return out;
}

function loadServerEnv(): Record<string, string> {
	const exampleEnv = parseEnvFile(path.join(rootDir, '.env.example'));
	const rootEnv = parseEnvFile(path.join(rootDir, '.env'));
	const merged: Record<string, string> = { ...exampleEnv, ...rootEnv };
	for (const [k, v] of Object.entries(process.env)) {
		if (v !== undefined) merged[k] = v;
	}
	// Pastikan test bisa membaca ADMIN_PASSWORD yang sama dengan server API
	for (const [k, v] of Object.entries(merged)) {
		if (process.env[k] === undefined) {
			process.env[k] = v;
		}
	}
	return merged;
}

const serverEnv = loadServerEnv();

export default defineConfig({
	testDir: './e2e',
	fullyParallel: false,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: 'http://localhost:5173',
		trace: 'on-first-retry'
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] }
		}
	],
	webServer: [
		{
			command: 'bun run dev',
			cwd: path.resolve(webDir, '../api'),
			url: 'http://localhost:8787/health',
			reuseExistingServer: !process.env.CI,
			env: serverEnv,
			timeout: 60_000
		},
		{
			command: 'bun run dev',
			cwd: webDir,
			url: 'http://localhost:5173',
			reuseExistingServer: !process.env.CI,
			env: serverEnv,
			timeout: 60_000
		}
	]
});
