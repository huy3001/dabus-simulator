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
  attributes,
  categories,
  companies,
  customers,
  deleteInventoryItem,
  getInventoryItem,
  getShipment,
  inventorySources,
  orders,
  products,
  saveInventoryItem,
  saveShipment,
  searchInventoryItems,
  searchShipments,
  updateInventoryItem,
  type Doc,
  type Resource,
  updateShipment,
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
  { plural: 'attributes', singular: 'attribute', label: 'attribute', resource: attributes },
];

const out = (doc: Doc) => withCamelAliases(doc);

const deletionResult = (identifier: string, deleted: boolean): NextResponse =>
  deleted
    ? json({ deleted: true, identifier })
    : json({ message: 'Resource not found' }, 404);

async function dispatch(req: Request, segments: string[]): Promise<NextResponse> {
  const method = req.method.toUpperCase();
  const params = new URL(req.url).searchParams;
  const [head, second, third] = segments;

  // Shipments
  if (head === 'shipments' && segments.length === 1 && method === 'GET') {
    return json({ shipments: (await searchShipments(parseDelta(params))).map(out) });
  }
  if (head === 'shipment' && segments.length === 1 && method === 'POST') {
    return json(out(await saveShipment(await readJsonBody(req))));
  }
  if (head === 'shipment' && second && segments.length === 2) {
    const shipment =
      method === 'GET'
        ? await getShipment(second)
        : method === 'PUT'
          ? await updateShipment(second, await readJsonBody(req))
          : null;
    if (method === 'GET' || method === 'PUT') {
      if (!shipment) return json({ message: 'Shipment not found' }, 404);
      return json(out(shipment));
    }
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
    if (
      second &&
      third === 'item' &&
      segments.length === 4 &&
      (method === 'GET' || method === 'PUT' || method === 'DELETE')
    ) {
      const sku = segments[3]!;
      if (method === 'DELETE') {
        return deletionResult(sku, await deleteInventoryItem(second, sku));
      }
      const item =
        method === 'GET'
          ? await getInventoryItem(second, sku)
          : await updateInventoryItem(second, sku, await readJsonBody(req));
      if (!item) throw notFound('inventory source item');
      return json(out(item));
    }
    if (second && third === 'items' && segments.length === 3 && method === 'POST') {
      const { inventory_source_items } = inventorySourceItemsSchema.parse(await readJsonBody(req));
      const saved: Doc[] = [];
      for (const item of inventory_source_items) saved.push(out(await saveInventoryItem(second, item)));
      return json({ inventorySourceItems: saved, inventory_source_items: saved });
    }
  }

  if (head === 'inventory-sources' && segments.length === 1 && method === 'GET') {
    const items = (await inventorySources.search(parseDelta(params), params)).map(out);
    return json({ inventorySources: items, inventory_sources: items });
  }
  if (head === 'inventory-source' && method === 'POST' && segments.length === 1) {
    return json(out(await inventorySources.create(await readJsonBody(req))));
  }
  if (head === 'inventory-source' && second && segments.length === 2) {
    if (method === 'DELETE') {
      return deletionResult(second, await inventorySources.remove!(second));
    }
    if (method === 'GET' || method === 'PUT') {
      const item =
        method === 'GET'
          ? await inventorySources.get(second)
          : await inventorySources.update(second, await readJsonBody(req));
      if (!item) throw notFound('inventory source');
      return json(out(item));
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
      if (method === 'DELETE' && resource.remove) {
        return deletionResult(second, await resource.remove(second));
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
