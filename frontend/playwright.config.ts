import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://127.0.0.1:3000",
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
      url: "http://127.0.0.1:8000/api/health",
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
      url: "http://127.0.0.1:3000",
      env: { BACKEND_URL: "http://127.0.0.1:8000", NEXT_PUBLIC_API_URL: "" },
    },
  ],
});
