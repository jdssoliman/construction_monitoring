export type DeliveryStatus = 'pending' | 'delivered' | 'rejected'

export type Role = 'admin' | 'site_engineer' | 'management'

export type Project = {
  id: number
  slug: string
  name: string
  location: string
  original_total_contract_price: number
  planned_cost_total: number
  delivered_cost_total: number
  start_date: string | null
  target_end_date: string | null
  created_at: string
  variation_orders: Array<{ id?: number; name: string; cost: number }>
}

export type Material = {
  id: number
  name: string
  unit: string
  low_stock_threshold: number
}

export type PlannedMaterial = {
  id: number
  material_id: number
  planned_quantity: number
  unit_cost: number
  planned_start: string | null
  planned_end: string | null
}

export type Delivery = {
  id: number
  material_id: number
  delivery_date: string
  quantity: number
  unit_cost: number
  receipt_url: string
  photo_url: string
  supplier: string
  status: DeliveryStatus
  notes: string
}

export type Usage = {
  id: number
  material_id: number
  usage_date: string
  quantity_used: number
  evidence_url: string
  notes: string
}

export type Dashboard = {
  summary: {
    total_materials: number
    planned_total: number
    delivered_total: number
    consumed_total: number
    on_hand_total: number
    pct_delivered_of_plan: number | null
    pct_consumed_of_plan: number | null
  }
  rollup: Array<{
    material_id: number
    name: string
    unit: string
    planned_quantity: number
    delivered_quantity: number
    consumed_quantity: number
    on_hand_quantity: number
    remaining_to_deliver: number
    variance_to_plan: number
  }>
  alerts: Array<{ type: string; material_id: number; material: string; message: string }>
  deliveries_daily: Array<{ date: string; delivered_quantity: number }>
  usage_daily: Array<{ date: string; consumed_quantity: number }>
}

export type User = {
  id: number
  username: string
  full_name: string
  role: Role
  is_active: boolean
  created_at: string | null
  project_slugs: string[]
}

