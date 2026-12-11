import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function scratch(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'panda-packaging-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  return root;
}

test('archive file matching preserves exclusions inside literal brace paths', async t => {
  const base = scratch(t);
  const {glob} = createRequire(require.resolve('@electron/asar'))('glob');
  for (const folder of ['plain', 'root{7,8}', 'root[19]']) {
    const cwd = path.join(base, folder);
    fs.mkdirSync(cwd);
    for (const file of ['keep.txt', 'skip.log']) fs.writeFileSync(path.join(cwd, file), 'x');
    for (const ignore of ['/skip.log', 'skip.log']) {
      assert.deepEqual(await glob('*', {cwd, root: cwd, ignore: [ignore]}), ['keep.txt']);
    }
  }
});

test('installer cleanup removes tracked paths only, asynchronously and synchronously', async t => {
  const base = scratch(t);
  const temp = createRequire(require.resolve('electron-winstaller'))('temp');
  temp.track();
  for (const sync of [false, true]) {
    const directory = await temp.mkdir({dir: base, prefix: 'dir{a,b}'});
    const file = await temp.open({dir: base, prefix: 'file{a,b}'});
    fs.closeSync(file.fd);
    fs.writeFileSync(path.join(directory, 'child'), 'x');
    const neighbor = directory.replace('dir{a,b}', 'dira');
    fs.writeFileSync(neighbor, 'keep');
    assert.deepEqual(sync ? temp.cleanupSync() : await temp.cleanup(), {files: 1, dirs: 1});
    assert.equal(fs.existsSync(directory), false);
    assert.equal(fs.existsSync(file.path), false);
    assert.equal(fs.readFileSync(neighbor, 'utf8'), 'keep');
  }
});
