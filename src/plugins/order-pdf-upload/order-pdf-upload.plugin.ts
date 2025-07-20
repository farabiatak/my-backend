// File: src/plugins/order-pdf-upload/order-pdf-upload.plugin.ts

import { PluginCommonModule, VendurePlugin } from '@vendure/core';

@VendurePlugin({
    imports: [PluginCommonModule],
    configuration: config => config,
    compatibility: '^3.0.0',
})
export class OrderPdfUploadPlugin {
    static init(): typeof OrderPdfUploadPlugin {
        return OrderPdfUploadPlugin;
    }
}
