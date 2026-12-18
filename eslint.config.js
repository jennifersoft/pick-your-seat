import { globalIgnores } from 'eslint/config';
import pluginVue from 'eslint-plugin-vue';
import { withVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting';

export default withVueTs(
    globalIgnores(['dist/', 'coverage/', 'playwright-report/', 'test-results/']),
    pluginVue.configs['flat/essential'],
    vueTsConfigs.recommended,
    skipFormatting
);
