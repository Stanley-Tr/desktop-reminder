const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { pruneLocales, copyPortableReadme } = require('../scripts/after-pack.cjs');
const { computeSha256 } = require('../scripts/pack-portable-zip.cjs');

test('afterPack pruneLocales keeps only en-US.pak and zh-CN.pak', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-locales-'));
  try {
    const localesDir = path.join(tempRoot, 'locales');
    await fs.mkdir(localesDir, { recursive: true });
    for (const file of ['en-US.pak', 'zh-CN.pak', 'fr.pak', 'de.pak', 'ja.pak', 'README.txt']) {
      await fs.writeFile(path.join(localesDir, file), 'stub', 'utf8');
    }

    const result = await pruneLocales(tempRoot);
    assert.deepEqual(result.kept, ['en-US.pak', 'zh-CN.pak']);
    assert.deepEqual(result.removed, ['de.pak', 'fr.pak', 'ja.pak']);
    assert.deepEqual((await fs.readdir(localesDir)).sort(), ['README.txt', 'en-US.pak', 'zh-CN.pak']);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('afterPack copyPortableReadme copies README-PORTABLE.txt and computeSha256 hashes archive contents', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-pack-'));
  try {
    const projectDir = path.resolve(__dirname, '..');
    await copyPortableReadme(tempRoot, projectDir);
    const readmePath = path.join(tempRoot, 'README-PORTABLE.txt');
    const content = await fs.readFile(readmePath, 'utf8');
    assert.match(content, /Zero-Trace Portability/);

    const hash = await computeSha256(readmePath);
    assert.match(hash, /^[0-9a-f]{64}$/);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});
