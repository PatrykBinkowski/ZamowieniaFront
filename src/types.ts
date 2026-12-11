export function formatLocalDate(date: Date | string | null | undefined): string {
  if (!date) return ''
  if (typeof date === 'string') return date.slice(0, 10)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseIsoDate(date: Date | string | null | undefined): Date | null {
  if (!date) return null
  if (date instanceof Date) return date
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`)
  return isNaN(parsed.getTime()) ? null : parsed
}

export function formatMoney(value: number | undefined | null): string {
  return `${Number(value ?? 0).toFixed(2)} zł`
}

export function extractErrorMessage(error: unknown, fallback = 'Wystąpił błąd.'): string {
  const err = error as {
    response?: { status?: number; data?: unknown }
    message?: string
  }
  const data = err?.response?.data
  if (typeof data === 'string' && data.trim().length > 0) {
    return data
  }
  if (data && typeof data === 'object' && 'message' in data) {
    const msg = (data as { message?: unknown }).message
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg
    }
  }
  if (typeof err?.message === 'string' && err.message.trim().length > 0) {
    return err.message
  }
  return fallback
}

export enum OrderStatus {
  OPEN = 'OPEN',
  CONFIRMED = 'CONFIRMED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export enum Role {
  ROLE_TRADER = 'ROLE_TRADER',
  ROLE_ACCOUNTANT = 'ROLE_ACCOUNTANT',
  ROLE_WAREHOUSEMAN = 'ROLE_WAREHOUSEMAN',
  ROLE_ADMIN = 'ROLE_ADMIN',
}

export interface Client {
  id?: number
  companyName: string
  email: string
  phone: string
  street: string
  buildingNumber: string
  city: string
  zipCode: string
  nip: string
  isActive: boolean
  orderRecordList?: OrderRecord[]
}

export interface ClientDTO {
  id: number
  companyName: string
  email: string
  phone: string
  street: string
  buildingNumber: string
  city: string
  zipCode: string
  nip: string
}

export interface OrderItem {
  id?: number
  quantity: number
  price: number
  product: Product
  orderRecord?: OrderRecord
}

export interface OrderRecord {
  id?: number
  client?: Client
  orderItemList: OrderItem[]
  orderDate: Date | string
  deliveryDate: Date | string
  status: OrderStatus
}

export interface Product {
  id?: number
  name: string
  description: string
  purchasePrice: number
  margin: number
  unit: string
  category: string
  inventoryQuantity: number
  purchaseDate?: Date | string | null
  isActive: boolean
  quantity?: number
  priceOverride?: number
  orderItemId?: number
}

export interface User {
  id?: number
  username: string
  password?: string
  temporaryPassword: boolean
  role: Role
}

export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  token: string
  temporaryPassword: boolean
}

export interface SignupRequest {
  username: string
  password: string
  role: Role
}

export interface ChangePasswordRequest {
  username: string
  oldPassword: string
  newPassword: string
  confirmPassword: string
}

export interface UpsertOrderRecordRequest {
  deliveryDate: Date | string
  clientId: number
  orderItemList: UpsertOrderItemRequest[]
}

export interface UpsertOrderItemRequest {
  orderItemId?: number
  productId: number
  quantity: number
  price: number
}

export interface OrderRecordDto {
  id: number
  orderDate: Date | string
  deliveryDate: Date | string
  status: OrderStatus
  orderItemList: OrderItem[]
  clientId: number
  clientName: string
}

export interface ClientOrdersDTO {
  client: Client
  orders: OrderRecord[]
}

export interface ProductDailySalesDTO {
  date: Date | string
  quantity: number
  price: number
}

export interface ProductQuantityDTO {
  productId: number
  quantitySum: number
}

export interface ProductProfitDTO {
  productId: number
  productName: string
  quantitySold: number
  revenue: number
  cost: number
}

export interface ReportSummaryDTO {
  dateFrom: string
  dateTo: string
  totalSales: number
  totalProfit: number
  orderCount: number
}

export interface DailySalesReportDTO {
  date: string
  confirmedSales: number
  confirmedOrderCount: number
  pendingSales: number
  pendingOrderCount: number
}

export interface DailyProfitReportDTO {
  date: string
  profit: number
}

export interface ProductProfitReportDTO {
  productId: number
  productName: string
  quantitySold: number
  revenue: number
  cost: number
  profit: number
}

export interface ReportDashboardDTO {
  dateFrom: string
  dateTo: string
  totalSales: number
  totalProfit: number
  orderCount: number
  pendingSales: number
  pendingOrderCount: number
  salesByDay: DailySalesReportDTO[]
  mostProfitableProducts: ProductProfitReportDTO[]
}

export function recommendedPrice(p: Product): number {
  return p.purchasePrice * (1 + 0.01 * p.margin)
}
