import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The figures are read from ../docs, outside this folder.
export default defineConfig({ base: "./", plugins: [react()], server: { fs: { allow: [".."] } } });
