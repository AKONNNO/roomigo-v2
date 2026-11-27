import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import dyadComponentTagger from '@dyad-sh/react-vite-component-tagger';

// https://vite.dev/config/
export default defineConfig({
  plugins: [dyadComponentTagger(), react()],
})
