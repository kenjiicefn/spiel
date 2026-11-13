import commonjs from "@rollup/plugin-commonjs";
import json from "@rollup/plugin-json";
import nodeResolve from "@rollup/plugin-node-resolve";
import typescript from "@rollup/plugin-typescript";

const out = "com.kilian.tiktok-live.sdPlugin/bin/plugin.js";

export default {
  input: "src/plugin.ts",
  output: { file: out, format: "esm", sourcemap: false, inlineDynamicImports: true },
  external: [/^node:/],
  onwarn(w, warn) { if (w.code === "CIRCULAR_DEPENDENCY" || w.code === "THIS_IS_UNDEFINED" || w.code === "EVAL") return; warn(w); },
  plugins: [
    nodeResolve({ browser: false, exportConditions: ["node"], preferBuiltins: true }),
    commonjs(),
    json(),
    typescript({ tsconfig: "./tsconfig.json", outDir: "com.kilian.tiktok-live.sdPlugin/bin", noEmitOnError: true }),
  ],
};
