import { defineConfig } from "vite";

// The figures are read from ../docs, outside this folder.
export default defineConfig({ base: "./", server: { fs: { allow: [".."] } } });
