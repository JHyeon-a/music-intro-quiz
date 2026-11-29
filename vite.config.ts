import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages는 https://<아이디>.github.io/music-intro-quiz/ 처럼 하위 경로에 올라가므로
  // 배포 워크플로(.github/workflows/deploy.yml)가 BASE_PATH를 넘겨준다. 로컬 개발은 '/'.
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
})
