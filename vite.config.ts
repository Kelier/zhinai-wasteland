import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  base: './',
  assetsInclude: ['**/*.ply.gz'],
  plugins: mode === 'hosted' ? [] : [viteSingleFile()],
}));
