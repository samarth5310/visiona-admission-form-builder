import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const manifestPath = path.join(root, 'ota', 'latest.json');
const updaterPath = path.join(root, 'src', 'utils', 'otaUpdater.ts');
const distDir = path.join(root, 'dist');
const zipPath = path.join(root, 'ota', 'dist.zip');

const bumpPatch = (version) => {
  const parts = version.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  parts[2] += 1;
  return parts.join('.');
};

const currentManifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  : { version: '1.0.0' };

const nextVersion = process.argv[2] || bumpPatch(currentManifest.version || '1.0.0');
const notes = process.argv[3] || `OTA release v${nextVersion}`;

// Update BUILTIN_BUNDLE_VERSION before Vite builds dist/
let updaterSource = fs.readFileSync(updaterPath, 'utf8');
updaterSource = updaterSource.replace(
  /export const BUILTIN_BUNDLE_VERSION = '[^']+';/,
  `export const BUILTIN_BUNDLE_VERSION = '${nextVersion}';`
);
fs.writeFileSync(updaterPath, updaterSource, 'utf8');

console.log(`Building production bundle for OTA v${nextVersion}...`);
execSync('npm run build', { stdio: 'inherit' });

if (!fs.existsSync(distDir)) {
  throw new Error('dist directory missing after build.');
}

fs.mkdirSync(path.dirname(zipPath), { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

console.log('Compressing dist/* into ota/dist.zip...');
if (process.platform === 'win32') {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${distDir}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: 'inherit' }
  );
} else {
  execSync(`cd "${distDir}" && zip -r "${zipPath}" .`, { stdio: 'inherit' });
}

const nextManifest = {
  version: nextVersion,
  url:
    currentManifest.url ||
    'https://raw.githubusercontent.com/samarth5310/visiona-admission-form-builder/main/ota/dist.zip',
  notes,
  publishedAt: new Date().toISOString(),
};

fs.writeFileSync(manifestPath, JSON.stringify(nextManifest, null, 2) + '\n', 'utf8');
const zipSizeMb = (fs.statSync(zipPath).size / (1024 * 1024)).toFixed(2);

console.log(`\nOTA v${nextVersion} packaged (${zipSizeMb} MB) -> ota/dist.zip`);
console.log('Next: commit and push ota/ and src/utils/otaUpdater.ts to GitHub.');
