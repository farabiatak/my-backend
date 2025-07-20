// File: src/index.ts

import { bootstrap, runMigrations, AssetService } from '@vendure/core';
import { config } from './vendure-config';
import { Readable } from 'stream';
import multer from 'multer';
import bodyParser from 'body-parser';

async function start() {
  // 1) DB göçleri ve Vendure başlatma
  await runMigrations(config);
  const app = await bootstrap(config);

  // 2) Express örneğini alın
  // @ts-ignore
  const expressApp = app.getHttpAdapter().getInstance();

  // 3) Multer + bodyParser
  const upload = multer({ storage: multer.memoryStorage() });
  expressApp.use(bodyParser.urlencoded({ extended: true }));

  // 4) AssetService’i Nest DI’dan çekin
  const assetService = app.get(AssetService);

  // 5) /upload-pdf endpoint’i
  expressApp.post(
    '/upload-pdf',
    upload.single('file'),
    async (req: any, res: any) => {
      console.log('🗂 POST /upload-pdf hit', req.file?.originalname, 'orderId:', req.body.orderId);
      try {
        const orderId = req.body.orderId;
        if (!orderId || !req.file) {
          return res.status(400).send('orderId and file are required');
        }
        // Buffer’ı stream’e çevir
        const stream = Readable.from(req.file.buffer);
        // Burada ilk argüman ctx yerine herhangi bir dummy nesne de geçiyor,
        // TS için `any` kullanıyoruz:
        const assetResult = await assetService.create(req as any, { file: stream });

        // assetUrlPrefix’i sabit olarak tanımlıyoruz
        const prefix = `http://localhost:${config.apiOptions.port}/assets`;
        const url = `${prefix}/${(assetResult as any).source}/${(assetResult as any).id}`;

        return res.json({ url });
      } catch (err) {
        console.error('Upload handler error:', err);
        return res.status(500).send('Upload failed');
      }
    },
  );

  console.log('✔️  /upload-pdf endpoint registered');
}

start().catch(err => {
  console.error(err);
  process.exit(1);
});
