import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    // Android 9 devices can run an old system WebView (Chrome 75 on the test VM):
    // transpile optional chaining and other newer syntax down for them.
    target: "chrome75",
  },
});
