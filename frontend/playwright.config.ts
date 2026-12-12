import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const api = "http://127.0.0.1:8100";

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    channel: process.env.HEARTBOX_BROWSER,
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command:
        process.platform === "win32"
          ? ".venv\\Scripts\\python.exe e2e_server.py"
          : ".venv/bin/python e2e_server.py",
      cwd: "../backend/heartbox",
      url: api + "/api/health",
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
      url: baseURL,
      env: { BACKEND_URL: api, NEXT_PUBLIC_API_URL: "" },
    },
  ],
});
