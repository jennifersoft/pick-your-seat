import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
    base: '/pick-your-seat/',
    plugins: [vue()],
    build: {
        rolldownOptions: {
            output: {
                // Cache Three.js independently of edits to the office and its furniture.
                codeSplitting: {
                    groups: [
                        { name: 'three-core', test: /three\.core\.js$/, priority: 2 },
                        { name: 'three-webgl', test: /three\.module\.js$/ }
                    ]
                }
            }
        }
    },
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url))
        }
    }
});
