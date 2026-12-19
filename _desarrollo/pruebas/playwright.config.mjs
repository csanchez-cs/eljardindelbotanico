// Pruebas de navegador del registro de viajeros.
// Uso: cd _desarrollo && npm install && npx playwright test --config pruebas/playwright.config.mjs
// Sirve la raíz del repositorio en http://localhost:8000 (origen «pruebas»)
// y en http://localhost:8001 (origen no configurado = vista previa).
// Nextcloud se simula con interceptación local: ninguna petición sale a la red.
import { defineConfig, devices } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Evita que Playwright adjunte una copia del formulario a los fallos.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const navegadores = (process.env.NAVEGADORES || "chromium").split(",");
const dispositivos = { chromium: "Desktop Chrome", firefox: "Desktop Firefox", webkit: "Desktop Safari" };

export default defineConfig({
  testDir: "navegador",
  outputDir: "../test-results",
  timeout: 60000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:8000",
    timezoneId: "Europe/Madrid",
    locale: "es-ES",
    trace: "off",
    screenshot: "off",
    video: "off",
    serviceWorkers: "block",
  },
  projects: navegadores.map((n) => ({ name: n, use: { ...devices[dispositivos[n]] } })),
  webServer: [
    { command: "python3 -m http.server 8000 --bind 127.0.0.1", cwd: raiz, url: "http://127.0.0.1:8000/checkin/", reuseExistingServer: true, stdout: "ignore", stderr: "ignore" },
    { command: "python3 -m http.server 8001 --bind 127.0.0.1", cwd: raiz, url: "http://127.0.0.1:8001/checkin/", reuseExistingServer: true, stdout: "ignore", stderr: "ignore" },
    // Resultado de la publicación de Netlify (_publicacion/), como vista previa.
    { command: "node _desarrollo/scripts/construir-publicacion.mjs && python3 -m http.server 8002 --bind 127.0.0.1 -d _publicacion", cwd: raiz, url: "http://127.0.0.1:8002/checkin/", reuseExistingServer: false, stdout: "ignore", stderr: "ignore" },
  ],
});
