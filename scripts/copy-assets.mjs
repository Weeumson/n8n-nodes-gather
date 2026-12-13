import { cpSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nodesSrc = join(root, 'nodes');
const nodesDist = join(root, 'dist', 'nodes');

function copyAssets(dir, relative = '') {
	for (const entry of readdirSync(dir)) {
		const from = join(dir, entry);
		const rel = relative ? join(relative, entry) : entry;
		if (statSync(from).isDirectory()) {
			copyAssets(from, rel);
			continue;
		}
		if (!/\.(svg|png|json)$/i.test(entry) || entry.endsWith('.ts')) {
			continue;
		}
		const to = join(nodesDist, rel);
		mkdirSync(dirname(to), { recursive: true });
		cpSync(from, to);
	}
}

mkdirSync(nodesDist, { recursive: true });
copyAssets(nodesSrc);
console.log('Copied node assets to dist/nodes');
