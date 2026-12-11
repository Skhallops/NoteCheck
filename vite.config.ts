import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // Android 9 devices can run an old system WebView (Chrome 75 on the test VM):
    // transpile optional chaining and other newer syntax down for them.
    target: "chrome75",
  },
});
