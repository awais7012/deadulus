import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [
        require('postcss-preset-env')(),
        require('postcss-minify-styles')(),
        require('postcss-calc')(),
      ],
    },
  },
});
