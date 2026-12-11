export type DrugItem = {
  id: string;
  code: string;
  generic_name: string;
  brand_name: string;
  category: string;
  category_label: string;
  dosage_form: string;
  strength: string;
  unit: string;
  default_reorder_level: number;
};

export type SupplierItem = {
  id: string;
  name: string;
  supplier_type: string;
  supplier_type_label: string;
  contact_person: string;
  phone: string;
};

export type InventoryBatchItem = {
  id: string;
  facility: string;
  facility_name: string;
  drug: string;
  drug_name: string;
  drug_unit: string;
  supplier: string | null;
  supplier_name: string;
  batch_number: string;
  quantity_received: number;
  quantity_on_hand: number;
  reorder_threshold: number;
  expiry_date: string;
  received_date: string;
  is_expired: boolean;
  is_low_stock: boolean;
};

export type PrescriptionQueueItem = {
  id: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  prescribed_by_name: string;
  status: "pending" | "partially_dispensed" | "dispensed" | "cancelled";
  clinical_notes: string;
  prescribed_at: string;
  items: {
    id: string;
    drug: string;
    drug_name: string;
    drug_unit: string;
    dosage_instruction: string;
    frequency: string;
    duration_days: number;
    quantity_prescribed: number;
    quantity_dispensed: number;
    remaining_quantity: number;
  }[];
};

export type PredictiveStockReport = {
  low_stock_drugs_count: number;
  critical_stockout_warnings: number;
  near_expiry_count: number;
  expired_count: number;
  predictions: {
    drug_id: string;
    drug_code: string;
    drug_name: string;
    unit: string;
    reorder_level: number;
    available_stock: number;
    consumed_last_30_days: number;
    avg_daily_consumption: number;
    estimated_days_to_stockout: number | null;
    stock_status: "CRITICAL_REORDER" | "LOW_STOCK" | "ADEQUATE";
  }[];
  near_expiry_batches: {
    id: string;
    drug_name: string;
    batch_number: string;
    quantity_on_hand: number;
    expiry_date: string;
    days_to_expiry: number;
  }[];
  expired_batches: {
    id: string;
    drug_name: string;
    batch_number: string;
    quantity_on_hand: number;
    expiry_date: string;
  }[];
  recent_transactions: {
    id: string;
    drug_name: string;
    batch_number: string;
    transaction_type: string;
    quantity_delta: number;
    reason: string;
    performed_by_name: string;
    created_at: string;
  }[];
};
