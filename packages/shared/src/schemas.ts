import { z } from 'zod';

/** Request-body validation for the Dabus simulator endpoints (server-side). */

const looseRecord = z.record(z.string(), z.unknown());

export const productSchema = z.looseObject({
  sku: z.string().min(1),
  name: z.string().min(1),
  price: z.number(),
  currency: z.string().optional(),
  status: z.string().optional(),
});

export const categorySchema = z.looseObject({
  code: z.string().min(1),
  name: z.string().nullish(),
  parent_code: z.string().nullish(),
  position: z.number().int().optional(),
});

export const customerSchema = z.looseObject({
  email: z.string().min(1),
  first_name: z.string(),
  last_name: z.string(),
  identifier: z.string().optional(),
});

export const companyAssociateSchema = z.looseObject({
  email: z.string().min(1),
  customer_id: z.string().min(1),
  roles: z.array(z.string().min(1)),
});

export const companyAssociatesSchema = z.array(companyAssociateSchema);

export const companySchema = z.looseObject({
  name: z.string().min(1),
  identifier: z.string().nullish(),
  email: z.string().nullish(),
  country: z.string().nullish(),
  status: z.string().min(1).default('Active'),
  associates: companyAssociatesSchema.default([]),
});

export const orderSchema = z.looseObject({
  order_number: z.string().min(1),
  order_origin: z.string().optional(),
  status: z.string().optional(),
  total: z.number().optional(),
  currency: z.string().optional(),
  contact_email: z.string().optional(),
  customer: looseRecord,
  order_items: z.array(looseRecord).optional(),
});

export const inventorySourceItemSchema = z.looseObject({
  sku: z.string().min(1),
  source_code: z.string().min(1).optional(),
  quantity: z.number().optional(),
  status: z.number().int().optional(),
});

export const inventorySourceItemsSchema = z.looseObject({
  inventory_source_items: z.array(inventorySourceItemSchema),
});

export const attributeSchema = z.looseObject({
  code: z.string().min(1),
  label: z.string().min(1),
  type: z.string().min(1),
  options: z.array(looseRecord).default([]),
});

export const inventorySourceSchema = z.looseObject({
  code: z.string().min(1),
  name: z.string().nullish(),
  description: z.string().nullish(),
  email: z.string().nullish(),
  contact_name: z.string().nullish(),
  country_id: z.string().nullish(),
  region_code: z.string().nullish(),
  city: z.string().nullish(),
  street: z.string().nullish(),
  postcode: z.string().nullish(),
  phone: z.string().nullish(),
});

export const shipmentSchema = z.looseObject({
  order_number: z.string().nullish(),
  carrier_code: z.string().min(1),
  track_number: z.string().min(1),
  carrier_url: z.string().nullish(),
  status: z.string().nullish(),
  despatch_date: z.string().nullish(),
  items: z.array(looseRecord).default([]),
});

export const shipmentUpdateSchema = z.looseObject({
  carrier_code: z.string().min(1).nullish(),
  status: z.string().nullish(),
  items: z.array(looseRecord).optional(),
});

export type ProductInput = z.infer<typeof productSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type CompanyAssociateInput = z.infer<typeof companyAssociateSchema>;
export type CompanyInput = z.infer<typeof companySchema>;
export type OrderInput = z.infer<typeof orderSchema>;
export type InventorySourceItemInput = z.infer<typeof inventorySourceItemSchema>;
export type AttributeInput = z.infer<typeof attributeSchema>;
export type InventorySourceInput = z.infer<typeof inventorySourceSchema>;
export type ShipmentInput = z.infer<typeof shipmentSchema>;
export type ShipmentUpdateInput = z.infer<typeof shipmentUpdateSchema>;
