// src/plugins/product-feed/product-feed.plugin.ts

import {
  PluginCommonModule,
  ProductVariantService,
  RequestContextService,
  Type,
  VendurePlugin,
} from '@vendure/core';
import { MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { PRODUCT_FEED_PLUGIN_OPTIONS } from './constants';
import { PluginInitOptions } from './types';
import { Request, Response, NextFunction } from 'express';

@VendurePlugin({
  imports: [PluginCommonModule],
  providers: [
    { provide: PRODUCT_FEED_PLUGIN_OPTIONS, useFactory: () => ProductFeedPlugin.options },
  ],
  configuration: (config) => config,
  compatibility: '^3.0.0',
})
export class ProductFeedPlugin {
  static options: PluginInitOptions;

  constructor(
    private readonly productVariantService: ProductVariantService,
    private readonly requestContextService: RequestContextService,
  ) {}

  static init(options: PluginInitOptions): Type<ProductFeedPlugin> {
    this.options = options;
    return ProductFeedPlugin;
  }

  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(async (req: Request, res: Response, next: NextFunction) => {
        if (req.path === '/product-feed.xml') {
          // 1) Vendure RequestContext
          const ctx = await this.requestContextService.fromRequest(req);

          const take = 40;
          let skip = 0;
          const out: string[] = [];
          out.push('<?xml version="1.0" encoding="UTF-8"?>');
          out.push('<products>');

          for (;;) {
            // 2) Pagination (findAll relations almaz)
            const { items, totalItems } = await this.productVariantService.findAll(ctx, { take, skip });

            for (const base of items) {
              // 3) İlişkiler için tek tek hydrate et
              const v = await this.productVariantService.findOne(ctx, base.id, [
                'options',
                'featuredAsset',
                'assets',
                'product',
                'product.featuredAsset',
                'product.assets',
              ]);
              if (!v) continue;

              // Fiyatı kanala göre uygula
              await this.productVariantService.applyChannelPriceAndTax(v, ctx);
              const price = (v.priceWithTax ?? 0) / 100;

              // Stok seviyesi (ENUM: IN_STOCK/LOW_STOCK/OUT_OF_STOCK)
              const stockLevel = await this.productVariantService.getSaleableStockLevel(ctx, v);

              // Renk / ölçü
              const { color, size } = getColorSize(v as any);

              // --- Görseller ---
              const variantFa = (v as any).featuredAsset;
              const productFa = (v as any).product?.featuredAsset;
              const variantAssets: any[] = (v as any).assets ?? [];
              const productAssets: any[] = (v as any).product?.assets ?? [];

              // Ana görsel adayı (öncelik sırası)
              const mainCandidate =
                variantFa?.preview ||
                variantFa?.source ||
                productFa?.preview ||
                productFa?.source ||
                variantAssets[0]?.preview ||
                productAssets[0]?.preview ||
                '';

              // normalize + absolute
              const mainImage = makeAbsolute(normalizeAssetPath(mainCandidate), req);

              // Ek görseller (varyant + ürün) – ana görsel hariç, tekilleştir
              const extraCandidates = [
                ...variantAssets.map(a => a?.preview || a?.source || ''),
                ...productAssets.map(a => a?.preview || a?.source || ''),
              ]
                .map(u => makeAbsolute(normalizeAssetPath(u), req))
                .filter(u => !!u && u !== mainImage);

              // XML node
              out.push('  <product>');
              out.push(`    <id>${v.id}</id>`);
              out.push(`    <name>${escapeXml((v as any).name ?? '')}</name>`);
              out.push(`    <sku>${escapeXml((v as any).sku ?? '')}</sku>`);
              out.push(`    <price>${price.toFixed(2)}</price>`);
              out.push(`    <stock>${escapeXml(String(stockLevel))}</stock>`);
              if (color) out.push(`    <color>${escapeXml(color)}</color>`);
              if (size) out.push(`    <size>${escapeXml(size)}</size>`);
              if (mainImage) out.push(`    <image>${escapeXml(mainImage)}</image>`);
              if (extraCandidates.length) {
                out.push('    <additionalImages>');
                for (const url of dedupe(extraCandidates)) {
                  out.push(`      <image>${escapeXml(url)}</image>`);
                }
                out.push('    </additionalImages>');
              }
              out.push('  </product>');
            }

            skip += take;
            if (skip >= totalItems) break;
          }

          out.push('</products>');
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          res.status(200).send(out.join('\n'));
          return;
        }
        next();
      })
      .forRoutes({ path: 'product-feed.xml', method: RequestMethod.ALL });
  }
}

// ---- Helpers ----
function escapeXml(unsafe: string) {
  return String(unsafe ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Windows backslash'lerini düzelt, /assets önekini garanti et */
function normalizeAssetPath(raw: string | undefined): string {
  if (!raw) return '';
  // Backslash -> slash
  let u = raw.replace(/\\/g, '/').trim();

  // Vendure varsayılanı: /assets/preview/... veya /assets/source/...
  if (u.startsWith('/assets/')) return u;
  if (u.startsWith('assets/')) return '/' + u;
  if (u.startsWith('preview/') || u.startsWith('source/')) return '/assets/' + u;

  // 'foo/bar.jpg' gibi çıplak path gelirse assets altına koy
  if (!u.startsWith('/')) return '/assets/' + u;

  return u;
}

/** Relatif yolu absolute hale getir (örn. http://localhost:3000/assets/...) */
function makeAbsolute(url: string | undefined, req: Request): string {
  if (!url) return '';
  let u = url.replace(/\\/g, '/').trim();
  if (/^https?:\/\//i.test(u)) return encodeURI(u);

  u = normalizeAssetPath(u);
  const base = process.env.PUBLIC_BASE_URL ?? `${req.protocol}://${req.get('host')}`;
  return encodeURI(`${base}${u}`);
}

function dedupe(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of list) {
    if (!x) continue;
    if (seen.has(x)) continue;
    seen.add(x);
    out.push(x);
  }
  return out;
}

function getColorSize(v: any): { color?: string; size?: string } {
  const opts: Array<any> = v?.options ?? [];
  let color: string | undefined;
  let size: string | undefined;
  for (const o of opts) {
    const gName = (o?.group?.name ?? '').toLowerCase();
    const gCode = (o?.group?.code ?? '').toLowerCase();
    const val = o?.name ?? o?.code ?? '';
    if (['renk', 'color', 'colour'].includes(gName) || ['renk', 'color'].includes(gCode)) {
      color = val;
    } else if (
      ['ölçü', 'olcu', 'size', 'beden', 'dimension'].includes(gName) ||
      ['size', 'olcu'].includes(gCode)
    ) {
      size = val;
    }
  }
  return { color, size };
}
