export type ItemStatus = 'matched' | 'pending';

export type ProcessingStatusId =
  | 'received'
  | 'sourcing'
  | 'partially_quoted'
  | 'quoted'
  | 'fulfillment'
  | 'completed';

export type PaymentStatusId = 'not_issued' | 'unpaid' | 'paid';

export type ScenarioId =
  | 'received'
  | 'sourcing'
  | 'partially_quoted'
  | 'quoted'
  | 'paid_fulfillment'
  | 'completed';

export type StatusTone = 'neutral' | 'info' | 'warning' | 'success';

export type EventKind = 'system' | 'buyer_message' | 'audit';

export interface PayerInfo {
  name: string;
  inn: string;
  kpp: string;
  address: string;
  email: string;
  isFictional: boolean;
  note: string;
}

export interface SupplierInfo {
  name: string;
  note: string;
}

export interface InvoiceInfo {
  number: string;
  filename: string;
  downloadUrl: string;
  previewUrl: string;
  isTraining: boolean;
  note: string;
  isAvailable: boolean;
  unavailableReason: string | null;
  scopeNote: string;
  fileSizeBytes: number;
}

export interface OrderItem {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: ItemStatus;
  isSimulatedMatch?: boolean;
}

export interface ShippingGroup {
  eta: string;
  itemCount: number;
  totalQuantity: number;
  subtotalKopecks: number;
}

export interface OrderActivityEvent {
  id: string;
  timestamp: string;
  occurredAtIso?: string | null;
  actor: string;
  title: string;
  detail: string | null;
  tone: StatusTone;
  kind: EventKind;
}

export interface CreateCommentRequest {
  message: string;
  authorName?: string;
}

export interface CreateCommentResponse {
  event: OrderActivityEvent;
}

export interface BuyerGuidance {
  headline: string;
  whatIsHappening: string;
  actionRequired: boolean;
  actionBadge: string;
  actionInstruction: string;
  whatHappensNext: string;
}

export interface ScenarioMeta {
  id: ScenarioId;
  shortLabel: string;
  pillLabel: string;
  description: string;
  isSourceDataset: boolean;
}

export interface OrderViewModel {
  scenario: ScenarioMeta;
  number: string;
  createdAtLabel: string;
  updatedAtLabel: string;
  currency: string;
  processingStatus: ProcessingStatusId;
  paymentStatus: PaymentStatusId;
  payer: PayerInfo;
  supplier: SupplierInfo;
  invoice: InvoiceInfo;
  items: OrderItem[];
  matchedCount: number;
  pendingCount: number;
  totalCount: number;
  matchedTotalKopecks: number;
  isTotalPreliminary: boolean;
  shippingGroups: ShippingGroup[];
  guidance: BuyerGuidance;
  timeline: OrderActivityEvent[];
  meta: {
    dataSource: 'sqlite';
    invoiceDownloadCount: number;
  };
}

export interface HealthResponse {
  status: 'ok';
  database: 'sqlite';
  ordersCount: number;
  uptimeSeconds: number;
}
