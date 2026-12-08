import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite' //modified to include tailwindcss plugin

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const selectedEnvironment = process.env.MIRACLESHINE_ENV
  const usesEnvironmentFile =
    selectedEnvironment === mode &&
    ['development', 'demonstration', 'production'].includes(mode)
  const envDir = fileURLToPath(new URL('..', import.meta.url))

  if (selectedEnvironment && selectedEnvironment !== mode) {
    throw new Error(
      `The selected ${selectedEnvironment} environment does not match Vite mode ${mode}.`,
    )
  }

  if (usesEnvironmentFile && !existsSync(join(envDir, `.env.${mode}`))) {
    throw new Error(
      `The root .env.${mode} file is required for ${mode} mode.`,
    )
  }

  return {
    envDir: usesEnvironmentFile ? envDir : undefined,
    plugins: [
      vue(),
      vueDevTools(),
      tailwindcss(), // added tailwindcss
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
