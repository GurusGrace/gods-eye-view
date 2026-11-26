// Simple forwarding to the original Vite config - no modifications
// Performance optimizations will be handled at the Tauri/host level
export { default } from './server/standalone/vite.config.js';
// Preserve existing test and tooling imports while provider modules are split.
export * from './server/providers/local.js';
