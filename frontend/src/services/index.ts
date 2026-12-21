import { api } from './api';
import type {
  ActiveShift,
  AnalyticsData,
  AuditEntry,
  TelegramOverview,
  BaseList,
  CashMovement,
  ContactOutcome,
  CurrentShift,
  JournalItem,
  Shift,
  ShiftRow,
  StaffHours,
  SummaryData,
  Board,
  ClientDetail,
  ClientList,
  ClientListItem,
  CompanySettings,
  CustomField,
  DashboardData,
  FieldValues,
  LoginResult,
  Paged,
  Purchase,
  PurchaseList,
  RangeParams,
  Reference,
  Role,
  Source,
  Stage,
  StaffUser,
  StaffUserWithStats,
  Pipeline,
  MenuItemConfig,
  Widget,
  ReportPage,
  ReportFilters,
  NotificationList,
  Task,
  TaskList,
  TaskType,
  User,
} from '../utils/types';

export type { LoginResult };

type Params = Record<string, string | number | boolean | undefined | null>;
const clean = (p: Params = {}) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const get = async <T>(url: string, params?: Params) => (await api.get<T>(url, { params: clean(params) })).data;
const post = async <T>(url: string, body?: unknown) => (await api.post<T>(url, body)).data;
const patch = async <T>(url: string, body?: unknown) => (await api.patch<T>(url, body)).data;
const put = async <T>(url: string, body?: unknown) => (await api.put<T>(url, body)).data;
const del = async (url: string) => {
  await api.delete(url);
};

export const authApi = {
  login: (username: string, password: string, remember: boolean) => post<LoginResult>('/auth/login', { username, password, remember }),
  google: (credential: string, remember: boolean) => post<LoginResult>('/auth/google', { credential, remember }),
  config: () => get<{ googleClientId: string | null }>('/auth/config'),
  me: () => get<User>('/auth/me'),
  demoAccounts: () => get<{ username: string; name: string; role: Role }[]>('/auth/demo-accounts'),
  logout: () => post('/auth/logout'),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<{ accessToken: string; refreshToken: string }>('/auth/change-password', { currentPassword, newPassword }),
};

export interface ClientBody {
  name: string;
  phone: string;
  phone2?: string | null;
  sourceId: string;
  pipelineId?: string;
  stageId?: string;
  ownerId?: string | null;
  fields: FieldValues | Record<string, unknown>;
  note?: string | null;
}

export interface PurchaseBody {
  product: string;
  amount: number;
  paymentMethod?: string | null;
  note?: string | null;
  purchasedAt?: string;
}

export const clientsApi = {
  list: (p: Params) => get<ClientList>('/clients', p),
  board: (p: Params) => get<Board>('/clients/board', p),
  get: (id: string) => get<ClientDetail>(`/clients/${id}`),
  create: (body: ClientBody) => post<ClientListItem>('/clients', body),
  update: (id: string, body: Partial<ClientBody>) => patch<ClientListItem>(`/clients/${id}`, body),
  remove: (id: string) => del(`/clients/${id}`),
  move: (id: string, body: { stageId: string; lostReason?: string | null; purchase?: PurchaseBody }) => post<ClientListItem>(`/clients/${id}/stage`, body),
  assign: (id: string, ownerId: string | null) => post<ClientListItem>(`/clients/${id}/assign`, { ownerId }),
  addNote: (id: string, text: string) => post(`/clients/${id}/notes`, { text }),
  addContact: (id: string, body: { outcome: ContactOutcome; text?: string | null; followUp?: { title: string; dueAt: string } }) => post(`/clients/${id}/contacts`, body),
  addPurchase: (id: string, body: PurchaseBody) => post<Purchase>(`/clients/${id}/purchases`, body),
  checkPhone: (phone: string) => get<{ exists: boolean; name?: string; owner?: string | null }>('/clients/check-phone', { phone }),
};

export const baseApi = {
  list: (p: Params) => get<BaseList>('/base', p),
  journal: (p: Params) => get<Paged<JournalItem>>('/base/journal', p),
};

export const cashApi = {
  current: () => get<CurrentShift>('/cash/current'),
  /** Азыр сменада тургандар (админ) */
  active: () => get<ActiveShift[]>('/cash/active'),
  /** Ким канча убакыт иштеди (админ) */
  hours: (p: Params) => get<StaffHours[]>('/cash/hours', p),
  shifts: (p: Params) => get<Paged<ShiftRow>>('/cash/shifts', p),
  shift: (id: string) => get<Shift>(`/cash/shifts/${id}`),
  open: (body: { openingCash: number; note?: string | null }) => post<Shift>('/cash/open', body),
  close: (body: { countedCash: number; note?: string | null; shiftId?: string }) => post<Shift>('/cash/close', body),
  addMovement: (body: { kind: 'INCOME' | 'EXPENSE'; amount: number; note: string }) => post<CashMovement>('/cash/movements', body),
  removeMovement: (id: string) => del(`/cash/movements/${id}`),
};

export const purchasesApi = {
  list: (p: Params) => get<PurchaseList>('/purchases', p),
  remove: (id: string) => del(`/purchases/${id}`),
};

export interface TaskBody {
  clientId: string;
  typeId?: string | null;
  title: string;
  dueAt: string;
  assigneeId?: string;
}

export const tasksApi = {
  list: (p: Params) => get<TaskList>('/tasks', p),
  create: (body: TaskBody) => post<Task>('/tasks', body),
  update: (id: string, body: Partial<TaskBody>) => patch<Task>(`/tasks/${id}`, body),
  complete: (id: string, result?: string | null) => post<Task>(`/tasks/${id}/complete`, { result: result || null }),
  reopen: (id: string) => post<Task>(`/tasks/${id}/reopen`),
  remove: (id: string) => del(`/tasks/${id}`),
};

export const notificationsApi = {
  list: () => get<NotificationList>('/notifications'),
};

export const reportsApi = {
  dashboard: (p: RangeParams, f: ReportFilters = {}) => get<DashboardData>('/reports/dashboard', { ...p, ...f }),
  summary: (p: RangeParams) => get<SummaryData>('/reports/summary', { ...p }),
  analytics: (p: RangeParams, f: ReportFilters = {}) => get<AnalyticsData>('/reports/analytics', { ...p, ...f }),
};

type StageBody = Pick<Stage, 'name' | 'color' | 'kind' | 'openState'> & { isActive?: boolean; pipelineId?: string };
type PipelineBody = { name: string; color: string; isActive?: boolean };
type ReportPageBody = { name: string; filters: ReportFilters; widgets: Widget[] };
type SourceBody = Pick<Source, 'name' | 'color'> & { isActive?: boolean };
type TaskTypeBody = Pick<TaskType, 'name' | 'icon'> & { isActive?: boolean };
type FieldBody = Pick<CustomField, 'label' | 'type' | 'options' | 'required' | 'showInList'> & { isActive?: boolean };
export type ReorderKind = 'pipelines' | 'stages' | 'sources' | 'task-types' | 'fields';

export const settingsApi = {
  reference: () => get<Reference>('/settings/reference'),
  update: (body: Omit<CompanySettings, 'id'>) => put<CompanySettings>('/settings', body),
  createPipeline: (b: PipelineBody) => post<Pipeline>('/settings/pipelines', b),
  updatePipeline: (id: string, b: Partial<PipelineBody>) => patch<Pipeline>(`/settings/pipelines/${id}`, b),
  deletePipeline: (id: string) => del(`/settings/pipelines/${id}`),
  saveMenu: (items: MenuItemConfig[]) => put<MenuItemConfig[]>('/settings/menu', items),
  resetMenu: () => del('/settings/menu'),
  saveDashboard: (widgets: Widget[]) => put<Widget[]>('/settings/dashboard', widgets),
  resetDashboard: () => del('/settings/dashboard'),
  createReportPage: (b: ReportPageBody) => post<ReportPage>('/settings/report-pages', b),
  updateReportPage: (id: string, b: Partial<ReportPageBody>) => patch<ReportPage>(`/settings/report-pages/${id}`, b),
  deleteReportPage: (id: string) => del(`/settings/report-pages/${id}`),
  createStage: (b: StageBody) => post<Stage>('/settings/stages', b),
  updateStage: (id: string, b: Partial<StageBody>) => patch<Stage>(`/settings/stages/${id}`, b),
  deleteStage: (id: string) => del(`/settings/stages/${id}`),
  createSource: (b: SourceBody) => post<Source>('/settings/sources', b),
  updateSource: (id: string, b: Partial<SourceBody>) => patch<Source>(`/settings/sources/${id}`, b),
  deleteSource: (id: string) => del(`/settings/sources/${id}`),
  createTaskType: (b: TaskTypeBody) => post<TaskType>('/settings/task-types', b),
  updateTaskType: (id: string, b: Partial<TaskTypeBody>) => patch<TaskType>(`/settings/task-types/${id}`, b),
  deleteTaskType: (id: string) => del(`/settings/task-types/${id}`),
  createField: (b: FieldBody) => post<CustomField>('/settings/fields', b),
  updateField: (id: string, b: FieldBody) => put<CustomField>(`/settings/fields/${id}`, b),
  deleteField: (id: string) => del(`/settings/fields/${id}`),
  reorder: (kind: ReorderKind, ids: string[]) => put(`/settings/reorder/${kind}`, { ids }),
  users: () => get<StaffUserWithStats[]>('/settings/users'),
  unlockUser: (id: string) => post<StaffUser>(`/settings/users/${id}/unlock`),
  transferClients: (id: string, toUserId: string) => post<{ clients: number; tasks: number }>(`/settings/users/${id}/transfer`, { toUserId }),
  createUser: (body: unknown) => post<StaffUser>('/settings/users', body),
  updateUser: (id: string, body: unknown) => patch<StaffUser>(`/settings/users/${id}`, body),
  telegram: () => get<TelegramOverview>('/settings/telegram'),
  addTelegram: (b: { name: string; lang: string }) => post<{ id: string }>('/settings/telegram', b),
  syncTelegram: () => post<{ linked: number }>('/settings/telegram/sync'),
  sendTelegram: (id: string) => post<void>(`/settings/telegram/${id}/send`),
  deleteTelegram: (id: string) => del(`/settings/telegram/${id}`),
  audit: (p: Params) => get<Paged<AuditEntry>>('/settings/audit', p),
};
