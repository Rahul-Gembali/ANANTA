export default {
  base: "./",
  build: {
    assetsInlineLimit: 200000,
    modulePreload: false,
    rollupOptions: { output: { codeSplitting: false } },
    chunkSizeWarningLimit: 2500,
  },
};
