const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

test('pre-commit blocks a failing fast check and allows a passing check in an isolated repository', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-hook-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const hooksPath = path.resolve(__dirname, '..', '.githooks');
  const env = { ...process.env };
  for (const name of Object.keys(env)) {
    if (name.toUpperCase().startsWith('GIT_')) {
      delete env[name];
    }
  }
  env.GIT_CONFIG_NOSYSTEM = '1';
  function git(args) {
    const result = spawnSync('git', args, {
      cwd: directory,
      encoding: 'utf8',
      env
    });
    if (result.error) {
      throw result.error;
    }
    return result;
  }
  const initialized = git(['init', '--template=']);
  assert.equal(initialized.status, 0, initialized.stderr);
  const commitArgs = [
    '-c', `core.hooksPath=${hooksPath}`,
    '-c', 'user.name=Hook Test',
    '-c', 'user.email=hook-test@example.invalid',
    '-c', 'commit.gpgsign=false',
    'commit', '--allow-empty', '-m', 'Verify pre-commit'
  ];
  await fs.writeFile(path.join(directory, 'package.json'), JSON.stringify({
    scripts: { check: 'node -e "process.exit(1)"' }
  }));
  const blocked = git(commitArgs);
  assert.notEqual(blocked.status, 0, 'The hook must reject a failing check.');
  assert.notEqual(git(['rev-parse', '--verify', 'HEAD']).status, 0);

  await fs.writeFile(path.join(directory, 'package.json'), JSON.stringify({
    scripts: { check: 'node -e "process.exit(0)"' }
  }));
  const allowed = git(commitArgs);
  assert.equal(allowed.status, 0, allowed.stderr);
  assert.equal(git(['rev-parse', '--verify', 'HEAD']).status, 0);
});
