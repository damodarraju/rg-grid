import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  splitting: false,
  sourcemap: false,
  minify: true,
  clean: true,
  outDir: "dist",
  tsconfig: "tsconfig.build.json",
  external: ["react", "react-dom", "lucide-react", "clsx", "tailwind-merge"],
  treeshake: true,
});
