const crypto = require('node:crypto');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

async function computeSha256(filePath) {
  const hash = crypto.createHash('sha256');
  const stream = fsSync.createReadStream(filePath);
  for await (const chunk of stream) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

function createZipArchive(stagingParentDir, folderName, destinationZip) {
  if (process.platform === 'win32') {
    const sourcePath = path.join(stagingParentDir, folderName);
    const result = spawnSync(
      'pwsh',
      [
        '-NoLogo',
        '-NoProfile',
        '-Command',
        `Compress-Archive -Path '${sourcePath.replace(/'/g, "''")}' -DestinationPath '${destinationZip.replace(/'/g, "''")}' -Force`
      ],
      { stdio: 'inherit' }
    );
    if (result.error) {
      throw result.error;
    }
    if (result.status !== 0) {
      throw new Error(`Compress-Archive failed with exit code ${result.status}`);
    }
    return;
  }

  const result = spawnSync('zip', ['-qr', destinationZip, folderName], {
    cwd: stagingParentDir,
    stdio: 'inherit'
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`zip failed with exit code ${result.status}`);
  }
}

async function packPortableZip(projectDir = path.resolve(__dirname, '..')) {
  const pkg = JSON.parse(await fs.readFile(path.join(projectDir, 'package.json'), 'utf8'));
  const distDir = path.join(projectDir, 'dist');
  const unpackedDir = path.join(distDir, 'win-unpacked');
  const folderName = `Desktop-Reminder-${pkg.version}-win-x64`;
  const zipFileName = `${folderName}.zip`;
  const zipFilePath = path.join(distDir, zipFileName);
  const checksumPath = path.join(distDir, 'SHA256SUMS.txt');
  const stagingRoot = await fs.mkdtemp(path.join(distDir, '.stage-'));
  const stagedFolder = path.join(stagingRoot, folderName);

  try {
    await fs.stat(unpackedDir);
    await fs.cp(unpackedDir, stagedFolder, { recursive: true });
    await fs.rm(zipFilePath, { force: true });
    createZipArchive(stagingRoot, folderName, zipFilePath);

    const sha256 = await computeSha256(zipFilePath);
    await fs.writeFile(checksumPath, `${sha256}  ${zipFileName}\n`, 'utf8');
    console.log(`Created portable archive: ${zipFileName}`);
    console.log(`SHA-256: ${sha256}`);
  } finally {
    await fs.rm(stagingRoot, { recursive: true, force: true });
  }
}

if (require.main === module) {
  packPortableZip().catch((error) => {
    console.error('Unable to create portable zip archive.', error);
    process.exit(1);
  });
}

module.exports = { computeSha256, packPortableZip };
