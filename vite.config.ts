import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths: the build works from any sub-path (GitHub/Codeberg Pages) and inside app shells.
  base: './',
  build: { outDir: 'dist', target: 'es2022', sourcemap: true },
  test: { include: ['tests/**/*.test.ts'] },
});
