export default {
  base: "./",
  build: {
    assetsInlineLimit: 2000000,
    modulePreload: false,
    rollupOptions: { output: { codeSplitting: false } },
    chunkSizeWarningLimit: 5000,
  },
};
