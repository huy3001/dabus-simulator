import type { NextResponse } from 'next/server';
import { inventorySourceItemsSchema } from '@dabus-simulator/shared';
import {
  HttpError,
  errorResponse,
  json,
  notFound,
  parseDelta,
  readJsonBody,
  withCamelAliases,
} from './http';
import {
  categories,
  companies,
  customers,
  orders,
  products,
  saveInventoryItem,
  searchInventoryItems,
  searchShipments,
  type Doc,
  type Resource,
} from './resources';

interface ResourceRoute {
  plural: string;
  singular: string;
  label: string;
  resource: Resource;
}

const RESOURCES: ResourceRoute[] = [
  { plural: 'products', singular: 'product', label: 'product', resource: products },
  { plural: 'orders', singular: 'order', label: 'order', resource: orders },
  { plural: 'categories', singular: 'category', label: 'category', resource: categories },
  { plural: 'companies', singular: 'company', label: 'company', resource: companies },
  { plural: 'customers', singular: 'customer', label: 'customer', resource: customers },
];

const out = (doc: Doc) => withCamelAliases(doc);

async function dispatch(req: Request, segments: string[]): Promise<NextResponse> {
  const method = req.method.toUpperCase();
  const params = new URL(req.url).searchParams;
  const [head, second, third] = segments;

  // Shipments (search only)
  if (head === 'shipments' && segments.length === 1 && method === 'GET') {
    return json({ shipments: (await searchShipments(parseDelta(params))).map(out) });
  }

  // Inventory source items
  if (head === 'inventory-source') {
    if (second === 'items' && segments.length === 2 && method === 'GET') {
      const items = (await searchInventoryItems(parseDelta(params))).map(out);
      return json({ inventorySourceItems: items, inventory_source_items: items });
    }
    if (second && third === 'item' && segments.length === 3 && method === 'POST') {
      return json(out(await saveInventoryItem(second, await readJsonBody(req))));
    }
    if (second && third === 'items' && segments.length === 3 && method === 'POST') {
      const { inventory_source_items } = inventorySourceItemsSchema.parse(await readJsonBody(req));
      const saved: Doc[] = [];
      for (const item of inventory_source_items) saved.push(out(await saveInventoryItem(second, item)));
      return json({ inventorySourceItems: saved, inventory_source_items: saved });
    }
  }

  for (const { plural, singular, label, resource } of RESOURCES) {
    if (head === plural && segments.length === 1 && method === 'GET') {
      return json({ [plural]: (await resource.search(parseDelta(params), params)).map(out) });
    }
    if (head !== singular) continue;

    if (segments.length === 1 && method === 'POST') {
      return json(out(await resource.create(await readJsonBody(req))));
    }
    if (segments.length === 2 && second) {
      if (method === 'GET') {
        const doc = await resource.get(second);
        if (!doc) throw notFound(label);
        return json(out(doc));
      }
      if (method === 'PUT') {
        const doc = await resource.update(second, await readJsonBody(req));
        if (!doc) throw notFound(label);
        return json(out(doc));
      }
    }
  }

  throw new HttpError(404, `No Dabus endpoint for ${method} /${segments.join('/')}.`);
}

export async function handleDabus(req: Request, segments: string[]): Promise<NextResponse> {
  try {
    return await dispatch(req, segments);
  } catch (err) {
    return errorResponse(err);
  }
}
