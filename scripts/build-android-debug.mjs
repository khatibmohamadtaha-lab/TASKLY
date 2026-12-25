import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';
const gradle = resolve(root, 'android', isWin ? 'gradlew.bat' : 'gradlew');
const editions = process.argv.slice(2).length ? process.argv.slice(2) : ['public', 'creator'];

for (const edition of editions) {
  if (!['public', 'creator'].includes(edition)) {
    console.error('Usage: npm run android:build:debug -- [public] [creator]');
    process.exit(2);
  }
}

function run(command, args, cwd = root) {
  console.log('\n> ' + command + ' ' + args.join(' '));
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: isWin });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (!existsSync(resolve(root, 'android'))) {
  console.error('Android project not found. Open the TASKLY repository root in VS Code.');
  process.exit(1);
}
if (!existsSync(gradle)) {
  console.error('Gradle wrapper not found in android/.');
  process.exit(1);
}

for (const edition of editions) {
  console.log('\n=== Building TASKLY ' + edition.toUpperCase() + ' ===');
  run(npm, ['run', 'build:' + edition]);
  run(npm, ['exec', '--', 'cap', 'sync', 'android']);

  const source = resolve(root, 'android/app/src/main/assets/public');
  const targetDir = resolve(root, 'android/app/src', edition, 'assets');
  const target = resolve(targetDir, 'public');
  if (!existsSync(source)) {
    console.error('Capacitor web assets were not generated: ' + source);
    process.exit(1);
  }
  mkdirSync(targetDir, { recursive: true });
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });

  // Do not let a later flavor accidentally package the previous flavor's bundle.
  rmSync(source, { recursive: true, force: true });

  const task = ':app:assemble' + edition[0].toUpperCase() + edition.slice(1) + 'Debug';
  run(gradle, ['--no-daemon', task], resolve(root, 'android'));
}

console.log('\nBuild complete. APK files are in android/app/build/outputs/apk/<edition>/debug/.');
