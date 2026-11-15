import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// D2_TEMPLATE_LITE project: the plain template plus the protected library.
// The `@` alias is part of the published component contract (`@/components/ui/...`), so the usage
// sheet, the component manifest and the model's imports all agree.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
