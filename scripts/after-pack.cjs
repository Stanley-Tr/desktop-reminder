const fs = require('node:fs/promises');
const path = require('node:path');

const KEPT_LOCALE_FILES = new Set(['en-US.pak', 'zh-CN.pak']);

async function pruneLocales(appOutDir, keptLocaleFiles = KEPT_LOCALE_FILES) {
  const localesDir = path.join(appOutDir, 'locales');
  let entries;
  try {
    entries = await fs.readdir(localesDir, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return { kept: [], removed: [] };
    }
    throw error;
  }

  const kept = [];
  const removed = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.pak')) {
      continue;
    }
    if (keptLocaleFiles.has(entry.name)) {
      kept.push(entry.name);
      continue;
    }
    await fs.unlink(path.join(localesDir, entry.name));
    removed.push(entry.name);
  }

  return { kept: kept.sort(), removed: removed.sort() };
}

async function copyPortableReadme(appOutDir, projectDir) {
  const source = path.join(projectDir, 'assets', 'README-PORTABLE.txt');
  const target = path.join(appOutDir, 'README-PORTABLE.txt');
  await fs.copyFile(source, target);
}

async function afterPack(context) {
  const projectDir = context.packager?.projectDir || path.resolve(__dirname, '..');
  const { kept, removed } = await pruneLocales(context.appOutDir);
  await copyPortableReadme(context.appOutDir, projectDir);
  console.log(`Portable afterPack: kept locales [${kept.join(', ')}], removed ${removed.length} unused locale packs.`);
}

module.exports = afterPack;
module.exports.KEPT_LOCALE_FILES = KEPT_LOCALE_FILES;
module.exports.pruneLocales = pruneLocales;
module.exports.copyPortableReadme = copyPortableReadme;
