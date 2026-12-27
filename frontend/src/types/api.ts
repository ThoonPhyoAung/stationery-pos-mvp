export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface Category {
  id: number;
  name: string;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  category: number;
  category_name: string;
  barcode: string | null;
  image_url: string | null;
  cost_price: string | null;
  selling_price: string;
  stock_quantity: number;
  low_stock_threshold: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductInput {
  name: string;
  category: number;
  barcode?: string | null;
  image_url?: string | null;
  cost_price?: string | null;
  selling_price: string;
  stock_quantity: number;
  low_stock_threshold?: number;
}

export type SaleType = "CASH" | "CREDIT";

export interface SaleItem {
  id: number;
  product: number;
  product_name: string;
  quantity: number;
  unit_cost: string | null;
  unit_price: string;
  subtotal: string;
}

export interface Sale {
  id: number;
  sale_type: SaleType;
  total_amount: string;
  amount_received: string | null;
  change_amount: string | null;
  customer_name: string | null;
  note: string | null;
  is_paid: boolean;
  paid_at: string | null;
  created_at: string;
  items: SaleItem[];
}

export interface CheckoutItemPayload {
  product_id: number;
  quantity: number;
}

export interface CheckoutPayload {
  sale_type: SaleType;
  amount_received?: string | null;
  customer_name?: string;
  note?: string;
  items: CheckoutItemPayload[];
}

export type ReportPeriod = "daily" | "monthly" | "yearly";

export interface SalesReport {
  total_sales: string;
  cash_collected: string;
  credit_outstanding: string;
  credit_collected: string;
  estimated_profit: string;
  sale_count: number;
}

export interface ProductQueryParams {
  search?: string;
  category?: number;
  low_stock?: boolean;
  include_inactive?: boolean;
}

export interface SalesQueryParams {
  status?: "unpaid";
  date?: string;
  month?: string;
  year?: string;
}

export interface ReportQueryParams {
  period: ReportPeriod;
  date?: string;
  month?: string;
  year?: string;
}
