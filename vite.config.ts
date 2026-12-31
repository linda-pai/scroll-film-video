import { defineConfig } from 'vitest/config';
import { htmlFromConfig } from './build/htmlFromConfig.ts';
import { validateConfig } from './build/validateConfig.ts';
import { config } from './src/config.ts';

// A typo in the config stops the build here, so it can never reach the live site.
validateConfig(config);

export default defineConfig({
  plugins: [htmlFromConfig(config)],
});
