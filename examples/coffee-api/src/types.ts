/** Types partagés de l'API. Montants en centimes, temps en millisecondes. */
export type Roast = 'light' | 'medium' | 'dark'
export interface Coffee { sku: string; name: string; origin: string; notes: string[]; roast: Roast; priceCents: number; weightGrams: number }
export interface CatalogQuery { text?: string; roast?: Roast; maxPrice?: number; sort?: 'price-asc' | 'price-desc' | 'name'; page?: number; perPage?: number }
export interface CatalogPage { items: Coffee[]; total: number; page: number; pages: number }
export interface OrderLine { sku: string; qty: number }
export interface Promo { code: string; kind: 'percent' | 'fixed' | 'free_shipping'; value: number; minTotal?: number; expiresAt?: number; stackable: boolean }
export type PromoRejection = 'unknown' | 'expired' | 'min_total' | 'not_stackable'
export interface PromoResult { discountCents: number; freeShipping: boolean; applied: string[]; rejected: { code: string; reason: PromoRejection }[] }
export type OrderStatus = 'pending' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded'
export type OrderEvent = 'pay' | 'prepare' | 'ship' | 'deliver' | 'cancel' | 'refund'
export interface Order { id: string; lines: OrderLine[]; totalCents: number; status: OrderStatus; history: { status: OrderStatus; at: number }[] }
export interface Quote { subtotal: number; discount: number; shipping: number; total: number; vat: number; promos: PromoResult }
export interface ApiRequest { method: string; path: string; query?: Record<string, string>; params?: Record<string, string>; body?: unknown }
export interface ApiResponse { status: number; body: unknown }
export type Handler = (req: ApiRequest) => ApiResponse | Promise<ApiResponse>
export class ShopError extends Error {
  code: string
  constructor(code: string, message: string = code) { super(message); this.name = 'ShopError'; this.code = code }
}
