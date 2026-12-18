import { packager } from '@electron/packager';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const { version: electronVersion } = JSON.parse(await readFile('node_modules/electron/package.json', 'utf8'));
const cache = resolve('.tmp/electron-cache');
const zipName = `electron-v${electronVersion}-win32-x64.zip`;

async function findCachedZip(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isFile() && entry.name === zipName) return path;
    if (entry.isDirectory()) {
      const zip = await findCachedZip(path);
      if (zip) return zip;
    }
  }
}

const stagingRoot = resolve('.tmp/desktop-staging');
await mkdir(stagingRoot, { recursive: true });
const staging = await mkdtemp(join(stagingRoot, 'app-'));
try {
  await cp('dist', join(staging, 'dist'), { recursive: true });
  for (const file of ['main.cjs', 'preload.cjs', 'host.cjs', 'project-files.cjs', 'icon.png']) {
    await cp(join('desktop', file), join(staging, file));
  }
  await writeFile(join(staging, 'package.json'), JSON.stringify({
    name: 'shiyu-camera-planner', productName: '视域', version, main: 'main.cjs',
    description: '摄像机布置与网络拓扑桌面工具', author: 'Camera Planner',
  }));

  const zip = await findCachedZip(cache);
  const runtime = zip ? { electronZipDir: dirname(zip) } : { download: { cacheRoot: cache } };
  const result = await packager({
    dir: staging, out: resolve('release', version), tmpdir: resolve('.tmp/package'),
    name: '视域', platform: 'win32', arch: 'x64', electronVersion, ...runtime,
    overwrite: true, asar: true, prune: false, icon: resolve('desktop/icon.ico'), appVersion: version,
    win32metadata: { CompanyName: 'Camera Planner', FileDescription: '视域 · 摄像机布置与拓扑', ProductName: '视域', InternalName: 'Shiyu' },
  });
  for (const directory of result) {
    await cp('docs/桌面版使用说明.md', join(directory, '使用说明.md'));
    await cp('docs/产品预设来源.md', join(directory, '产品预设来源.md'));
    await cp('THIRD_PARTY_NOTICES.md', join(directory, 'THIRD_PARTY_NOTICES.md'));
    await writeFile(join(directory, '启动桌面版.cmd'), '@echo off\r\nchcp 65001 >nul\r\nstart "" "%~dp0视域.exe" %*\r\n');
  }
  await writeFile('release/latest.json', JSON.stringify({ version, path: `release/${version}/视域-win32-x64/视域.exe` }, null, 2));
  console.log(result);
} finally {
  if (dirname(resolve(staging)) === stagingRoot) await rm(staging, { recursive: true, force: true });
}
