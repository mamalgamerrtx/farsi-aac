import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths, so the built app also works from a subfolder.
  base: './',
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: './src/test-setup.ts' },
})
