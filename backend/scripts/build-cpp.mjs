import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';

const sourcePath = path.join(backendDir, 'daa_engine.cpp');
const outputPath = path.join(backendDir, isWin ? 'daa_engine.exe' : 'daa_engine');

const args = [
  '-O2',
  '-std=c++17',
  '-Wall',
  '-Wextra',
  '-Wpedantic',
  ...(isWin ? ['-static-libstdc++', '-static-libgcc'] : []),
  sourcePath,
  '-o',
  outputPath,
];

console.log(`Compiling C++ DAA engine for ${process.platform}...`);
execFileSync('g++', args, { stdio: 'inherit' });
console.log(`Built: ${path.basename(outputPath)}`);
