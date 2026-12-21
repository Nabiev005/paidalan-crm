export type Role = 'ADMIN' | 'SELLER' | 'REGISTRAR';
export type StageKind = 'OPEN' | 'WON' | 'LOST';
export type OpenState = 'NEW' | 'WORK' | 'PROCESS';
/** Кардардын абалы: ачык кардар «карала элек», «иштелүүдө» же «процессте» болот (backend'деги openStateWhere) */
export type WorkState = 'NEW' | 'WORK' | 'PROCESS' | 'WON' | 'LOST';
export type FieldType = 'TEXT' | 'TEXTAREA' | 'NUMBER' | 'MONEY' | 'SELECT' | 'DATE' | 'CHECKBOX';
export type TaskIcon = 'phone' | 'message' | 'meeting' | 'mail' | 'other';
export type ActivityType = 'CREATED' | 'UPDATED' | 'STAGE_CHANGED' | 'ASSIGNED' | 'NOTE' | 'TASK_CREATED' | 'TASK_DONE' | 'PURCHASE' | 'CONTACT';
export type ContactOutcome = 'NO_ANSWER' | 'THINKING' | 'CALL_LATER' | 'WILL_COME' | 'REFUSED';
/** Базадагы абал: акыркы сүйлөшүүнүн жыйынтыгы же жабык кадам */
export type BaseStatus = ContactOutcome | 'NONE' | 'SOLD';
export type RangePreset = 'today' | 'yesterday' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export type Permission =
  | 'dashboard.view'
  | 'clients.view'
  | 'clients.create'
  | 'clients.edit'
  | 'clients.delete'
  | 'clients.assign'
  | 'clients.export'
  | 'pipeline.view'
  | 'pipeline.move'
  | 'purchases.view'
  | 'purchases.manage'
  | 'tasks.view'
  | 'tasks.manage'
  | 'base.view'
  | 'cash.manage'
  | 'reports.view'
  | 'settings.manage'
  | 'users.manage'
  | 'audit.view';

export interface User {
  id: string;
  name: string;
  username: string;
  role: Role;
  phone: string | null;
  permissions: Permission[];
}

export interface LoginResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CompanySettings {
  id: number;
  companyName: string;
  phone: string | null;
  address: string | null;
  autoAssign: boolean;
}

export interface Pipeline {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Stage {
  id: string;
  pipelineId: string;
  name: string;
  color: string;
  kind: StageKind;
  openState: OpenState;
  sortOrder: number;
  isActive: boolean;
}

export interface Source {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  isActive: boolean;
}

export interface TaskType {
  id: string;
  name: string;
  icon: TaskIcon;
  sortOrder: number;
  isActive: boolean;
}

export interface CustomField {
  id: string;
  label: string;
  type: FieldType;
  options: string[];
  required: boolean;
  showInList: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface Staff {
  id: string;
  name: string;
  role: Role;
  isActive: boolean;
}

// ───────────── Админ жөндөгөн беттер ─────────────

export type WidgetType =
  | 'kpi_newClients'
  | 'kpi_sales'
  | 'kpi_revenue'
  | 'kpi_conversion'
  | 'trend_revenue'
  | 'trend_newClients'
  | 'trend_sales'
  | 'funnel'
  | 'sources'
  | 'top_products'
  | 'tasks'
  | 'recent_clients'
  | 'sellers'
  | 'registrars'
  | 'lost_reasons';

export type WidgetSize = 3 | 4 | 6 | 8 | 12;

export interface Widget {
  id: string;
  type: WidgetType;
  size: WidgetSize;
  options?: { pipelineId?: string };
}

export interface MenuItemConfig {
  key: string;
  label?: string | null;
  hidden: boolean;
  roles: Role[];
}

export interface ReportFilters {
  pipelineId?: string | null;
  sourceId?: string | null;
  ownerId?: string | null;
}

export interface ReportPage {
  id: string;
  name: string;
  filters: ReportFilters;
  widgets: Widget[];
  sortOrder: number;
}

export interface Reference {
  settings: CompanySettings;
  layout: { menu: MenuItemConfig[] | null; dashboard: Widget[] };
  pipelines: Pipeline[];
  reportPages: ReportPage[];
  stages: Stage[];
  sources: Source[];
  taskTypes: TaskType[];
  fields: CustomField[];
  staff: Staff[];
}

export type FieldValues = Record<string, string | number | boolean>;

type Ref = { id: string; name: string };

export interface ClientListItem {
  id: string;
  name: string;
  phone: string;
  phone2: string | null;
  stage: Pick<Stage, 'id' | 'name' | 'color' | 'kind' | 'pipelineId'>;
  source: Pick<Source, 'id' | 'name' | 'color'> | null;
  owner: Ref | null;
  createdBy: Ref;
  fields: FieldValues;
  note: string | null;
  lostReason: string | null;
  stageChangedAt: string;
  wonAt: string | null;
  lastOutcome: ContactOutcome | null;
  createdAt: string;
  nextTask: { id: string; title: string; dueAt: string } | null;
  purchaseCount: number;
}

export interface ClientList extends Paged<ClientListItem> {
  counts: Record<'ALL' | WorkState, number>;
}

export interface BoardClient {
  id: string;
  name: string;
  phone: string;
  source: Pick<Source, 'id' | 'name' | 'color'> | null;
  owner: Ref | null;
  fields: FieldValues;
  stageChangedAt: string;
  createdAt: string;
  nextTask: { id: string; title: string; dueAt: string } | null;
  overdue: boolean;
  purchaseTotal: number;
}

export interface Board {
  pipeline: Pipeline;
  columns: { stage: Stage; total: number; clients: BoardClient[] }[];
  closedDays: number;
}

export interface Purchase {
  id: string;
  clientId: string;
  product: string;
  amount: number;
  paymentMethod: string | null;
  note: string | null;
  purchasedAt: string;
  seller: Ref;
}

export interface Task {
  id: string;
  clientId: string;
  title: string;
  dueAt: string;
  doneAt: string | null;
  result: string | null;
  type: TaskType | null;
  assignee: Ref;
  createdBy?: Ref;
  client?: { id: string; name: string; phone: string; stage?: Pick<Stage, 'id' | 'name' | 'color'> };
}

export interface Activity {
  id: string;
  type: ActivityType;
  text: string | null;
  outcome?: ContactOutcome | null;
  data: Record<string, unknown> | null;
  createdAt: string;
  user: Ref | null;
}

export interface ClientDetail extends Omit<ClientListItem, 'nextTask' | 'purchaseCount'> {
  purchases: Purchase[];
  tasks: Task[];
  activities: Activity[];
}

export interface PurchaseRow extends Purchase {
  client: { id: string; name: string; phone: string; source: Pick<Source, 'id' | 'name' | 'color'> | null; _count: { purchases: number } };
}

export interface PurchaseList extends Paged<PurchaseRow> {
  summary: { count: number; revenue: number; average: number; clients: number; repeatClients: number };
}

export interface TaskList extends Paged<Task> {
  counts: { overdue: number; today: number; upcoming: number; done: number; open: number };
}

export type Granularity = 'hour' | 'day' | 'month';

export interface TrendPoint {
  key: string;
  newClients: number;
  revenue: number;
  sales: number;
}

export interface SourceStat {
  id: string;
  name: string;
  color: string;
  leads: number;
  won: number;
  conversion: number;
  revenue: number;
}

export interface DashboardData {
  granularity: Granularity;
  kpis: Record<'newClients' | 'sales' | 'revenue' | 'conversion', { value: number; change: number | null }>;
  trend: TrendPoint[];
  funnels: { id: string; name: string; stages: { id: string; name: string; color: string; kind: StageKind; count: number }[] }[];
  sources: SourceStat[];
  topProducts: { product: string; count: number; revenue: number }[];
  tasks: { overdue: number; upcoming: Task[] };
  recent: ClientListItem[];
}

export interface SellerStat {
  id: string;
  name: string;
  role: Role;
  isActive: boolean;
  newClients: number;
  won: number;
  lost: number;
  conversion: number;
  sales: number;
  revenue: number;
  averageCheck: number;
  openClients: number;
  tasksDone: number;
  tasksOverdue: number;
}

export interface AnalyticsData {
  granularity: Granularity;
  summary: { newClients: number; sales: number; revenue: number; conversion: number; won: number; lost: number; unassigned: number; averageCheck: number };
  trend: TrendPoint[];
  sellers: SellerStat[];
  sources: SourceStat[];
  registrars: { id: string; name: string; role: Role; registered: number; won: number; conversion: number }[];
  lostReasons: { reason: string; count: number }[];
  topProducts: { product: string; count: number; revenue: number }[];
}

export interface StaffUser {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: Role;
  phone: string | null;
  isActive: boolean;
  isDemo: boolean;
  /** Башкы админ (дүкөндүн ээси): аны өзүнөн башка эч ким өзгөртө албайт */
  isOwner: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  createdAt: string;
}

export interface StaffStats {
  openClients: number;
  wonThisMonth: number;
  registeredThisMonth: number;
  openTasks: number;
  overdueTasks: number;
  lastActionAt: string | null;
}

export type StaffUserWithStats = StaffUser & { stats: StaffStats };

export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  data: unknown;
  createdAt: string;
  user: { name: string } | null;
}

export interface RangeParams {
  preset: RangePreset;
  from?: string;
  to?: string;
}

export type NotificationKind = 'task_overdue' | 'task_due' | 'task_assigned' | 'client_assigned' | 'client_unassigned';

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  /** Качан «жаңы» болот; null — тизмеде гана көрүнөт */
  notifyAt: string | null;
  at: string;
  clientId: string;
  clientName: string;
  title?: string;
  by?: string | null;
}

export interface NotificationList {
  items: NotificationItem[];
  counts: { overdue: number; today: number };
}

// ───────────── База ─────────────

export interface BaseClient {
  id: string;
  name: string;
  phone: string;
  status: BaseStatus;
  stage: Pick<Stage, 'id' | 'name' | 'color' | 'kind' | 'pipelineId'>;
  source: Pick<Source, 'id' | 'name' | 'color'> | null;
  owner: Ref | null;
  note: string | null;
  lostReason: string | null;
  createdAt: string;
  contactCount: number;
  lastContact: { text: string | null; outcome: ContactOutcome; createdAt: string; user: Ref | null } | null;
  lastPurchase: { product: string; amount: number; purchasedAt: string } | null;
  purchaseTotal: number;
}

export interface BaseList extends Paged<BaseClient> {
  counts: Record<BaseStatus, number>;
}

export interface JournalItem extends Activity {
  client: { id: string; name: string; phone: string };
}

// ───────────── Касса ─────────────

export interface ShiftTotals {
  sales: number;
  salesAmount: number;
  cashSales: number;
  nonCashSales: number;
  unknownSales: number;
  income: number;
  expense: number;
  expected: number;
}

export interface ShiftRow {
  id: string;
  number: number;
  openedAt: string;
  openedBy: Ref;
  openingCash: number;
  openNote: string | null;
  closedAt: string | null;
  closedBy: Ref | null;
  expectedCash: number | null;
  countedCash: number | null;
  closeNote: string | null;
  difference: number | null;
}

export interface CashMovement {
  id: string;
  kind: 'INCOME' | 'EXPENSE';
  amount: number;
  note: string;
  createdAt: string;
  user: Ref;
}

export interface Shift extends ShiftRow {
  totals: ShiftTotals;
  movements: CashMovement[];
  purchases: { id: string; product: string; amount: number; paymentMethod: string | null; isCash: boolean; createdAt: string; seller: Ref; client: Ref }[];
}

/** Колдонуучунун өз сменасы жана акыркы жабылган сменада калган акча */
export interface CurrentShift {
  shift: Shift | null;
  last: { cash: number; name: string } | null;
}

export type ActiveShift = ShiftRow & { totals: ShiftTotals };

export interface StaffHours extends Ref {
  shifts: number;
  minutes: number;
  working: boolean;
}

// ───────────── Эсеп ─────────────

export interface SummaryData {
  range: { from: string; to: string };
  totals: Record<WorkState, number>;
  pipelines: DashboardData['funnels'];
}

/** Telegram'дан күнүмдүк эсеп ала турган адам */
export interface TelegramRecipient {
  id: string;
  name: string;
  lang: 'ky' | 'ru';
  linked: boolean;
  telegramName: string | null;
  link: string | null;
  lastSentAt: string | null;
  lastError: string | null;
}

export interface TelegramOverview {
  configured: boolean;
  bot: string | null;
  error: string | null;
  recipients: TelegramRecipient[];
}
