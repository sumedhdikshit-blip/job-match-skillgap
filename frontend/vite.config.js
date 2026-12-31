import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { checkSettings } from './settings.js'

const rules = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url))).headers[0].headers

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // "npm run preview" sends the same security headers as the hosted site, so problems show up here first
  const env = loadEnv(mode, process.cwd())
  checkSettings(env)
  const server = env.VITE_API_URL || ''
  const headers = Object.fromEntries(rules.map(({ key, value }) => [key, value.replace('connect-src', `connect-src ${server}`)]))
  return { plugins: [react()], preview: { headers } }
})
