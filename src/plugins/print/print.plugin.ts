import * as path from 'path';
import { AdminUiExtension } from '@vendure/ui-devkit/compiler';
import { PluginCommonModule, Type, VendurePlugin } from '@vendure/core';

import { PRINT_PLUGIN_OPTIONS } from './constants';
import { PluginInitOptions } from './types';
@VendurePlugin({
    imports: [PluginCommonModule],
    providers: [{ provide: PRINT_PLUGIN_OPTIONS, useFactory: () => PrintPlugin.options }],
    configuration: config => {
        // Plugin-specific configuration
        // such as custom fields, custom permissions,
        // strategies etc. can be configured here by
        // modifying the `config` object.
        return config;
    },
    compatibility: '^3.0.0',
})
export class PrintPlugin {
    static options: PluginInitOptions;

    static init(options: PluginInitOptions): Type<PrintPlugin> {
        this.options = options;
        return PrintPlugin;
    }

    static ui: AdminUiExtension = {
        id: 'print-ui',
        extensionPath: path.join(__dirname, 'ui'),
        routes: [{ route: 'print', filePath: 'routes.ts' }],
        providers: ['providers.ts'],
    };
}
