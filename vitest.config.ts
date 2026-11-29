import { join } from "node:path";
import { defineConfig } from "vitest/config";
import { selectCompatHost } from "./scripts/pi-compat-host.mjs";

export default defineConfig({
  resolve: {
    // Pi's extension loader maps the pi-ai root to this view (TypeBox `Type`, a `TUnsafe` `StringEnum`); tests see what loaded extensions see.
    alias: [{
      find: /^@earendil-works\/pi-ai$/,
      replacement: join(selectCompatHost().host, "dist/core/extensions/pi-ai-extension-view.js"),
    }],
  },
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 10000,
    setupFiles: ["tests/setup/no-persist-maps.ts", "tests/setup/key-hint-fixture.ts"],
  }
});
