import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: ["src/index.ts"],
    format: ["esm"],
    dts: true,
    clean: true
  },
  {
    entry: ["src/cli.ts"],
    format: ["esm"],
    clean: false,
    banner: { js: "#!/usr/bin/env node" }
  }
]);
