// Module-level singleton — every component on `/metrics` shares the same
// `state` and computed datasets. SSG-safe: `fetch` is guarded by
// `typeof window !== 'undefined'`.
//
// The log downloads are NOT started on import — the page calls
// `ensureDashboardData()` on mount, so importing the store from a prerender
// pass costs nothing. Every consumer of this store lives on `/metrics`.
//
// API usage comes from summaries rolled up at build time by
// scripts/build-metrics.mjs, not from the raw log: a per-month summary for the
// default view, and a per-day summary of one month, loaded only when the
// filters narrow to that single month (the charts then group by day). Both are
// imported through import.meta.glob, so Vite ships them as content-hashed
// chunks; the glob also tolerates the files not having been generated.

import { reactive, computed, shallowRef, watch, watchEffect, type ComputedRef, type ShallowRef } from 'vue'
import {
  sectionInSector,
  firstSectionOfSector,
  type DataSource,
  type FilterKey,
  type Sector,
} from '@/data/dashboard-charts'

// Dictionary-coded table written by scripts/build-metrics.mjs. `period` is a
// YYYY-MM month in the monthly summary and a YYYY-MM-DD day in a daily one.
interface SummaryTable {
  fields: string[]
  dicts:  Record<string, unknown[]>
  rows:   unknown[][]
}

interface SummaryRow {
  period:   string
  lfi:      string
  tpp:      string
  family:   string
  version:  string
  endpoint: string
  method:   string
  ok:       number
  volume:   number
  rtSum:    number
  rtN:      number
  records:  number
}

interface MonthlySummary {
  latestDay: string
  table:     SummaryTable
}

interface DailySummary {
  table: SummaryTable
}

// Loose raw shapes — external JSON may have missing keys. The transform
// functions normalise to safe defaults before anything reactive sees them.
interface RawPaymentRow {
  date?: string
  lfinamekey?: string
  tppname?: string
  paymentconsenttype?: string
  count?: number
  amount?: number
  status?: string
}

// Rows of payment-size-bands.json — one per date + LFI + TPP + status + band.
// The file is a periodic export of the per-payment log, already banded
// upstream; it is committed as received apart from two fix-ups applied when a
// new export lands:
//
//   1. TPP names are canonicalised. The export carries both the historical and
//      the current legal name for several TPPs (e.g. "MASHREQ" alongside
//      "MASHREQ BANK PSC"), while payments-log.json — which populates the
//      dashboard's TPP filter — only ever uses one spelling. Left as-is,
//      selecting the canonical name silently drops the other spelling's rows.
//   2. `bandmin` is rewritten to the band's lower edge. Upstream it is the
//      smallest amount observed in the group, which `paymentSizeBands` below
//      would order the x-axis by.
interface RawPaymentBandRow {
  date?: string
  lfinamekey?: string
  tppname?: string
  status?: string
  band?: string
  bandmin?: number
  count?: number
  amount?: number
}

interface RawAuthRow {
  date?: string
  lfinamekey?: string
  url?: string
  totalapicalls?: number
}

// One summary row: the raw log rows sharing a period, LFI, TPP, endpoint,
// method and success/error outcome. `day` is '' in the monthly summary.
export interface ApiRow {
  month:    string
  day:      string
  lfi:      string
  tpp:      string
  family:   string
  version:  string
  endpoint: string
  method:   string
  volume:   number
  errors:   number
  status:   'success' | 'error'
  avgMs:    number
  p50:      number
  p95:      number
  p99:      number
  /** Total execution time, in ms, of the timed calls this row absorbed. */
  rtSum:    number
  /** Number of timed calls this row absorbed. Response-time averages are
   *  `Σ rtSum / Σ rtN` (a per-call mean) — see `meanResponseMs`. */
  rtN:      number
  /** Number of raw log rows this row absorbed. */
  records:  number
}

export type PaymentStatusGroup = 'Successful' | 'Failed' | 'Pending'

export interface PaymentRow {
  month:        string
  day:          string
  lfi:          string
  tpp:          string
  consentType:  string
  count:        number
  amount:       number
  successCount: number
  failCount:    number
  status:       PaymentStatusGroup
  rawStatus:    string
}

// A count of payments whose individual amounts fell in one AED size band. The
// banding is done over raw per-payment amounts at build time, so unlike
// `PaymentRow` — where a row's only size signal is its mean ticket — this is an
// exact reading of the size distribution.
export interface PaymentBandRow {
  month:     string
  day:       string
  lfi:       string
  tpp:       string
  band:      string
  /** Lower edge of the band in AED — orders the x-axis without the chart
   *  restating the band edges the rollup script owns. */
  bandMin:   number
  count:     number
  amount:    number
  status:    PaymentStatusGroup
  rawStatus: string
}

export type AuthEndpointType = 'auth' | 'doConfirm' | 'doFail' | 'other'

export interface AuthRow {
  month: string
  day:   string
  lfi:   string
  url:   string
  type:  AuthEndpointType
  count: number
}

export interface DashboardKpis {
  totalApiCalls:  number
  totalApiErrors: number
  errorRate:      string
  avgResponseMs:  number
  totalPayments:  number
  totalAmountAed: number
  successRate:    string
  avgPaymentSize: string
  consentsAuthorized: number
  conversionRate:     string
  momGrowth:          string
  cancellationRate:   string
}

export interface FilterOptions {
  lfis:           string[]
  tpps:           string[]
  months:         string[]
  apiFamilies:    string[]
  paymentLfis:    string[]
  paymentTpps:    string[]
  paymentMonths:  string[]
  authLfis:       string[]
  authMonths:     string[]
}

// Each filter is a list of selected values. An empty list means "all" —
// no constraint on that dimension.
export interface DashboardFilters {
  lfi:       string[]
  tpp:       string[]
  month:     string[]
  apiFamily: string[]
}

export interface DashboardState {
  filters:              DashboardFilters
  sector:               Sector
  activeSection:        string
  sidebarCollapsed:     boolean
  excludePartialMonths: boolean
}

// YYYY-MM of the current calendar month. Months matching this are still in
// progress, so the default view excludes them to avoid skewed comparisons.
const CURRENT_MONTH = new Date().toISOString().substring(0, 7)

const SUCCESS_STATUSES = new Set<string>([
  'AcceptedSettlementCompleted',
  'AcceptedCreditSettlementCompleted',
  'AcceptedWithoutPosting',
])
const FAILED_STATUSES = new Set<string>(['Rejected'])

const RT_EXCLUDED_ENDPOINTS: readonly string[] = [
  '/account-access-consents',
  '/account-access-consents/:consentId',
  '/payment-consents/:consentId',
  '/auth',
]

function decodeSummary(table: SummaryTable | undefined): SummaryRow[] {
  if (!table || !Array.isArray(table.rows) || !Array.isArray(table.fields)) return []
  const { fields, dicts, rows } = table
  return rows.map((tuple) => {
    const row: Record<string, unknown> = {}
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i] as string
      const dict = dicts?.[field]
      row[field] = dict ? dict[tuple[i] as number] : tuple[i]
    }
    return row as unknown as SummaryRow
  })
}

function transformApiRow(row: SummaryRow): ApiRow {
  const isDaily = row.period.length > 7
  const isError = row.ok !== 1
  const avgMs   = row.rtN > 0 ? Math.round(row.rtSum / row.rtN) : 0

  return {
    month:    row.period.substring(0, 7),
    day:      isDaily ? row.period : '',
    lfi:      row.lfi,
    tpp:      row.tpp,
    family:   row.family,
    version:  row.version,
    endpoint: row.endpoint,
    method:   row.method,
    volume:   row.volume,
    errors:   isError ? row.volume : 0,
    status:   isError ? 'error' : 'success',
    avgMs,
    p50: Math.round(avgMs * 0.85),
    p95: Math.round(avgMs * 1.5),
    p99: Math.round(avgMs * 2.2),
    rtSum:    row.rtSum,
    rtN:      row.rtN,
    records:  row.records,
  }
}

// Average response time over summary rows: their total execution time divided
// by their total timed calls, so every call carries equal weight.
export function meanResponseMs(rows: readonly ApiRow[]): number {
  let sum = 0
  let n = 0
  for (const r of rows) {
    sum += r.rtSum
    n += r.rtN
  }
  return n > 0 ? Math.round(sum / n) : 0
}

function transformPaymentRow(row: RawPaymentRow): PaymentRow {
  const date  = row.date ?? ''
  const month = date.substring(0, 7) || 'unknown'
  const day   = date.substring(0, 10) || 'unknown'

  const lfi         = row.lfinamekey ?? 'Unknown'
  const tpp         = row.tppname ?? 'Unknown'
  const consentType = row.paymentconsenttype ?? 'Unknown'
  const count       = row.count ?? 0
  const amount      = row.amount ?? 0
  const rawStatus   = row.status ?? ''

  let statusGroup: PaymentStatusGroup
  if (SUCCESS_STATUSES.has(rawStatus))     statusGroup = 'Successful'
  else if (FAILED_STATUSES.has(rawStatus)) statusGroup = 'Failed'
  else                                     statusGroup = 'Pending'

  const successCount = statusGroup === 'Successful' ? count : 0
  const failCount    = statusGroup === 'Failed'     ? count : 0

  return { month, day, lfi, tpp, consentType, count, amount, successCount, failCount, status: statusGroup, rawStatus }
}

function transformPaymentBandRow(row: RawPaymentBandRow): PaymentBandRow {
  const date      = row.date ?? ''
  const rawStatus = row.status ?? ''

  let statusGroup: PaymentStatusGroup
  if (SUCCESS_STATUSES.has(rawStatus))     statusGroup = 'Successful'
  else if (FAILED_STATUSES.has(rawStatus)) statusGroup = 'Failed'
  else                                     statusGroup = 'Pending'

  return {
    month:   date.substring(0, 7) || 'unknown',
    day:     date.substring(0, 10) || 'unknown',
    lfi:     row.lfinamekey ?? 'Unknown',
    tpp:     row.tppname ?? 'Unknown',
    band:    row.band ?? 'Unknown',
    bandMin: row.bandmin ?? 0,
    count:   row.count ?? 0,
    amount:  row.amount ?? 0,
    status:  statusGroup,
    rawStatus,
  }
}

function transformAuthRow(row: RawAuthRow): AuthRow {
  const date  = row.date ?? ''
  const month = date.substring(0, 7) || 'unknown'
  const day   = date.substring(0, 10) || 'unknown'
  const lfi   = row.lfinamekey ?? 'Unknown'
  const url   = row.url ?? ''
  const count = row.totalapicalls ?? 0

  let type: AuthEndpointType = 'other'
  if (url.endsWith('/doConfirm'))      type = 'doConfirm'
  else if (url.endsWith('/doFail'))    type = 'doFail'
  else if (url === '/auth')            type = 'auth'

  return { month, day, lfi, url, type, count }
}

// Shallow: the rows are replaced wholesale and never mutated, so deep
// reactive proxies over thousands of rows would be pure overhead.
//
// The monthly API summary covers the whole log, so it alone drives the filter
// options and sector detection. `rawApiData` (defined after `state`) swaps in
// a month's daily summary when that month is the only one selected.
const monthlyApiData:  ShallowRef<ApiRow[]> = shallowRef<ApiRow[]>([])
const dailyApiData:    ShallowRef<Record<string, ApiRow[]>> = shallowRef<Record<string, ApiRow[]>>({})
const latestApiDay:    ShallowRef<string> = shallowRef<string>('')
const rawPaymentData:  ShallowRef<PaymentRow[]> = shallowRef<PaymentRow[]>([])
const rawAuthData:     ShallowRef<AuthRow[]>    = shallowRef<AuthRow[]>([])
const rawPaymentBandData: ShallowRef<PaymentBandRow[]> = shallowRef<PaymentBandRow[]>([])

const monthlySummaryModules = import.meta.glob<MonthlySummary>(
  '../data/generated/metrics/api-monthly.json',
  { import: 'default' },
)
const dailySummaryModules = import.meta.glob<DailySummary>(
  '../data/generated/metrics/api-daily-*.json',
  { import: 'default' },
)

// LFI → directory sector ('bank' | 'insurer'), loaded at runtime from the
// build-time map (public/api/lfi-sectors.json, generated from the participants
// directory `lfi_type` flag).
const lfiSectorMap = reactive<Record<string, string>>({})

// Insurers observed in the API log: any LFI that has called the `insurance`
// API family. Banks never call it, so this both confirms directory-listed
// insurers and catches new entrants not yet reflected in the directory map.
const observedInsurerLfis = computed<Set<string>>(() => {
  const s = new Set<string>()
  for (const r of monthlyApiData.value) if (r.family === 'insurance') s.add(r.lfi)
  return s
})

// Resolve an LFI's sector. Insurance wins from either signal (observed
// insurance traffic or the directory flag); everything else — including keys
// we've never seen — defaults to banking.
export function sectorOf(lfi: string): Sector {
  if (observedInsurerLfis.value.has(lfi)) return 'insurance'
  if (lfiSectorMap[lfi] === 'insurer') return 'insurance'
  return 'banking'
}

export const filterOptions: FilterOptions = reactive({
  lfis:          [] as string[],
  tpps:          [] as string[],
  months:        [] as string[],
  apiFamilies:   [] as string[],
  paymentLfis:   [] as string[],
  paymentTpps:   [] as string[],
  paymentMonths: [] as string[],
  authLfis:      [] as string[],
  authMonths:    [] as string[],
})

function uniqueSorted<T>(values: readonly T[]): T[] {
  return [...new Set(values)].sort()
}

// Called by `/metrics` on mount. Idempotent — repeat calls are ignored.
let dataRequested = false

export function ensureDashboardData(): void {
  if (dataRequested) return
  dataRequested = true
  loadDataIfClient()
}

// Months whose daily summary has been requested. Cleared on failure so a
// transient error doesn't stop a later retry.
const dailyRequested = new Set<string>()

function loadDailyApiData(month: string): void {
  if (typeof window === 'undefined' || dailyRequested.has(month)) return
  const load = dailySummaryModules[`../data/generated/metrics/api-daily-${month}.json`]
  if (!load) return
  dailyRequested.add(month)
  load()
    .then(summary => {
      dailyApiData.value = {
        ...dailyApiData.value,
        [month]: decodeSummary(summary?.table).map(transformApiRow),
      }
    })
    .catch(err => {
      dailyRequested.delete(month)
      console.error(`[dashboard] Failed to load the daily API summary for ${month}`, err)
    })
}

function loadDataIfClient(): void {
  if (typeof window === 'undefined') return

  const loadMonthly = Object.values(monthlySummaryModules)[0]
  if (loadMonthly) {
    loadMonthly()
      .then(summary => {
        latestApiDay.value = summary?.latestDay ?? ''
        monthlyApiData.value = decodeSummary(summary?.table).map(transformApiRow)
      })
      .catch(err => console.error('[dashboard] Failed to load the monthly API summary', err))
  } else {
    console.error('[dashboard] The API summaries were not generated — run `npm run build:metrics`')
  }

  watch(singleSelectedMonth, month => { if (month) loadDailyApiData(month) }, { immediate: true })

  fetch('/api/payments-log.json')
    .then(r => r.json() as Promise<unknown>)
    .then(json => {
      const arr = Array.isArray(json) ? (json as RawPaymentRow[]) : []
      rawPaymentData.value = arr.map(transformPaymentRow)
    })
    .catch(err => console.error('[dashboard] Failed to load payments-log.json', err))

  fetch('/api/payment-size-bands.json')
    .then(r => r.json() as Promise<unknown>)
    .then(json => {
      const arr = Array.isArray(json) ? (json as RawPaymentBandRow[]) : []
      rawPaymentBandData.value = arr.map(transformPaymentBandRow)
    })
    .catch(err => console.error('[dashboard] Failed to load payment-size-bands.json', err))

  fetch('/api/auth-log.json')
    .then(r => r.json() as Promise<unknown>)
    .then(json => {
      const arr = Array.isArray(json) ? (json as RawAuthRow[]) : []
      rawAuthData.value = arr.map(transformAuthRow)
    })
    .catch(err => console.error('[dashboard] Failed to load auth-log.json', err))

  // Sector map is best-effort: the family-based fallback in `sectorOf` still
  // classifies insurers from the API log if this file is missing.
  fetch('/api/lfi-sectors.json')
    .then(r => r.json() as Promise<unknown>)
    .then(json => {
      if (json && typeof json === 'object' && !Array.isArray(json)) {
        Object.assign(lfiSectorMap, json as Record<string, string>)
      }
    })
    .catch(() => { /* non-fatal */ })
}

export const state: DashboardState = reactive({
  filters: { lfi: [], tpp: [], month: [], apiFamily: [] },
  sector: 'banking',
  activeSection: 'api-volumes',
  sidebarCollapsed: false,
  excludePartialMonths: true,
})

// The month the filters narrow to, when exactly one is selected. The charts
// then group by day, so the API data switches to that month's daily summary.
const singleSelectedMonth: ComputedRef<string | null> = computed(() =>
  state.filters.month.length === 1 ? (state.filters.month[0] ?? null) : null,
)

// Until the daily summary arrives this falls back to the monthly rows, so the
// totals stay put and only the by-day charts wait.
const rawApiData: ComputedRef<ApiRow[]> = computed(() => {
  const month = singleSelectedMonth.value
  return (month && dailyApiData.value[month]) || monthlyApiData.value
})

const rawRtData: ComputedRef<ApiRow[]> = computed(() =>
  rawApiData.value.filter(r =>
    r.status === 'success' && !RT_EXCLUDED_ENDPOINTS.includes(r.endpoint),
  ),
)

// Filter option lists are scoped to the active sector so the dropdowns only
// offer LFIs/TPPs/months/families that exist within it. Recomputed whenever the
// source data, the sector map, or the selected sector changes.
watchEffect(() => {
  const sec = state.sector
  const api = monthlyApiData.value.filter(r => sectorOf(r.lfi) === sec)
  filterOptions.lfis        = uniqueSorted(api.map(r => r.lfi))
  filterOptions.tpps        = uniqueSorted(api.map(r => r.tpp))
  filterOptions.months      = uniqueSorted(api.map(r => r.month))
  filterOptions.apiFamilies = uniqueSorted(api.map(r => r.family))

  const pay = rawPaymentData.value.filter(r => sectorOf(r.lfi) === sec)
  filterOptions.paymentLfis   = uniqueSorted(pay.map(r => r.lfi).filter(v => v !== 'Unknown'))
  filterOptions.paymentTpps   = uniqueSorted(pay.map(r => r.tpp).filter(v => v !== 'Unknown'))
  filterOptions.paymentMonths = uniqueSorted(pay.map(r => r.month).filter(v => v !== 'unknown'))

  const auth = rawAuthData.value.filter(r => sectorOf(r.lfi) === sec)
  filterOptions.authLfis   = uniqueSorted(auth.map(r => r.lfi).filter(v => v !== 'Unknown'))
  filterOptions.authMonths = uniqueSorted(auth.map(r => r.month).filter(v => v !== 'unknown'))
})

// The most recent day in the API log is still being ingested, so the dashboard
// reports data as complete up to the day before it. Null until the log loads.
export const dataUpTo: ComputedRef<string | null> = computed(() => {
  const latest = latestApiDay.value
  if (!/^\d{4}-\d{2}-\d{2}$/.test(latest)) return null
  const d = new Date(`${latest}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().substring(0, 10)
})

// The earliest month the data does not fully cover. A month only counts as
// full once `dataUpTo` reaches its last day — so if the log stops short of a
// month's end, that month stays hidden even after the calendar has moved on.
// Falls back to the calendar month until the log loads, and never runs later
// than it, so the in-progress month is always excluded.
const firstPartialMonth: ComputedRef<string> = computed(() => {
  if (!dataUpTo.value) return CURRENT_MONTH
  const d = new Date(`${dataUpTo.value}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  const month = d.toISOString().substring(0, 7)
  return month < CURRENT_MONTH ? month : CURRENT_MONTH
})

// Skip when the user has explicitly picked one or more months — their
// selection wins over the partial-month exclusion.
function monthIsAllowed(month: string): boolean {
  if (state.filters.month.length) return state.filters.month.includes(month)
  if (state.excludePartialMonths && month >= firstPartialMonth.value) return false
  return true
}

export const filteredApiData: ComputedRef<ApiRow[]> = computed(() =>
  rawApiData.value.filter(r =>
    sectorOf(r.lfi) === state.sector                                              &&
    (!state.filters.lfi.length       || state.filters.lfi.includes(r.lfi))       &&
    (!state.filters.tpp.length       || state.filters.tpp.includes(r.tpp))       &&
    monthIsAllowed(r.month)                                                       &&
    (!state.filters.apiFamily.length || state.filters.apiFamily.includes(r.family)),
  ),
)

export const filteredSuccessApiData: ComputedRef<ApiRow[]> = computed(() =>
  filteredApiData.value.filter(r => r.status === 'success'),
)

export const filteredPaymentData: ComputedRef<PaymentRow[]> = computed(() =>
  rawPaymentData.value.filter(r =>
    sectorOf(r.lfi) === state.sector                                &&
    (!state.filters.lfi.length || state.filters.lfi.includes(r.lfi)) &&
    (!state.filters.tpp.length || state.filters.tpp.includes(r.tpp)) &&
    monthIsAllowed(r.month),
  ),
)

export const filteredSuccessPaymentData: ComputedRef<PaymentRow[]> = computed(() =>
  filteredPaymentData.value.filter(r =>
    r.status === 'Successful' && r.lfi !== 'Unknown',
  ),
)

export const filteredAllPaymentData: ComputedRef<PaymentRow[]> = computed(() =>
  filteredPaymentData.value.filter(r => r.lfi !== 'Unknown'),
)

// Successful payments only, matching the other charts in the Payment Volumes
// section. Mirrors the `filteredPaymentData` predicates — the band rows carry
// the same LFI/TPP/month dimensions, so the shared filters apply unchanged.
export const filteredPaymentBandData: ComputedRef<PaymentBandRow[]> = computed(() =>
  rawPaymentBandData.value.filter(r =>
    sectorOf(r.lfi) === state.sector                                &&
    r.status === 'Successful'                                       &&
    r.lfi !== 'Unknown'                                             &&
    (!state.filters.lfi.length || state.filters.lfi.includes(r.lfi)) &&
    (!state.filters.tpp.length || state.filters.tpp.includes(r.tpp)) &&
    monthIsAllowed(r.month),
  ),
)

// Every band present in the *unfiltered* rollup, ordered by lower edge. The
// chart draws its x-axis from this so the bands stay put as filters change —
// a filter that empties a band shows a zero-height bar rather than dropping a
// column and resizing the axis under the user.
export const paymentSizeBands: ComputedRef<string[]> = computed(() => {
  const edges = new Map<string, number>()
  for (const r of rawPaymentBandData.value) {
    if (r.band !== 'Unknown') edges.set(r.band, r.bandMin)
  }
  return [...edges.entries()].sort((a, b) => a[1] - b[1]).map(([band]) => band)
})

export const filteredAuthData: ComputedRef<AuthRow[]> = computed(() =>
  rawAuthData.value.filter(r =>
    sectorOf(r.lfi) === state.sector                                &&
    (!state.filters.lfi.length || state.filters.lfi.includes(r.lfi)) &&
    monthIsAllowed(r.month),
  ),
)

export const filteredRtData: ComputedRef<ApiRow[]> = computed(() =>
  rawRtData.value.filter(r =>
    sectorOf(r.lfi) === state.sector                                              &&
    (!state.filters.lfi.length       || state.filters.lfi.includes(r.lfi))       &&
    (!state.filters.tpp.length       || state.filters.tpp.includes(r.tpp))       &&
    monthIsAllowed(r.month)                                                       &&
    (!state.filters.apiFamily.length || state.filters.apiFamily.includes(r.family)),
  ),
)

export const kpis: ComputedRef<DashboardKpis> = computed(() => {
  const successRows = filteredApiData.value.filter(r => r.status === 'success')
  const errorRows   = filteredApiData.value.filter(r => r.status === 'error')
  const totalVol    = successRows.reduce((s, r) => s + r.volume, 0)
  const totalErr    = errorRows.reduce((s, r) => s + r.volume, 0)

  const avgRtMs = meanResponseMs(filteredRtData.value)

  // Payment metrics: successful only, excluding unknown LFI.
  const successData    = filteredSuccessPaymentData.value
  const allPaymentData = filteredPaymentData.value.filter(r => r.lfi !== 'Unknown')
  const totalPayments  = successData.reduce((s, r) => s + r.count, 0)
  const totalAmountAed = successData.reduce((s, r) => s + r.amount, 0)
  const allPaymentCount = allPaymentData.reduce((s, r) => s + r.count, 0)
  const successRate     = allPaymentCount > 0
    ? ((totalPayments / allPaymentCount) * 100).toFixed(1)
    : '0.0'
  const avgPaymentSize = totalPayments > 0
    ? (totalAmountAed / totalPayments).toFixed(2)
    : '0.00'

  // Auth metrics: derived from filteredAuthData by endpoint type.
  const authData       = filteredAuthData.value
  const authCount      = authData.filter(r => r.type === 'auth').reduce((s, r) => s + r.count, 0)
  const doConfirmCount = authData.filter(r => r.type === 'doConfirm').reduce((s, r) => s + r.count, 0)
  const doFailCount    = authData.filter(r => r.type === 'doFail').reduce((s, r) => s + r.count, 0)

  const conversionRate = authCount > 0
    ? ((doConfirmCount / authCount) * 100).toFixed(1)
    : '0.0'
  const cancellationRate = authCount > 0
    ? ((doFailCount / authCount) * 100).toFixed(1)
    : '0.0'

  // MoM growth in consents authorized: latest two months containing doConfirm
  // activity within the current filter scope.
  const doConfirmMonths = uniqueSorted(
    authData.filter(r => r.type === 'doConfirm' && r.month !== 'unknown').map(r => r.month),
  )
  let momGrowth = '0.0'
  if (doConfirmMonths.length >= 2) {
    const latest = doConfirmMonths[doConfirmMonths.length - 1]
    const prior  = doConfirmMonths[doConfirmMonths.length - 2]
    const latestCount = authData
      .filter(r => r.type === 'doConfirm' && r.month === latest)
      .reduce((s, r) => s + r.count, 0)
    const priorCount = authData
      .filter(r => r.type === 'doConfirm' && r.month === prior)
      .reduce((s, r) => s + r.count, 0)
    if (priorCount > 0) {
      const pct = ((latestCount - priorCount) / priorCount) * 100
      momGrowth = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}`
    }
  }

  return {
    totalApiCalls:  totalVol + totalErr,
    totalApiErrors: totalErr,
    errorRate: (totalVol + totalErr) > 0
      ? ((totalErr / (totalVol + totalErr)) * 100).toFixed(1)
      : '0.0',
    avgResponseMs: avgRtMs,
    totalPayments,
    totalAmountAed,
    successRate,
    avgPaymentSize,
    consentsAuthorized: doConfirmCount,
    conversionRate,
    momGrowth,
    cancellationRate,
  }
})

// Add `value` to a filter if absent, remove it if present. Mutates in place
// so the reactive array notifies dependent computeds.
export function toggleFilter(key: FilterKey, value: string): void {
  const values = state.filters[key]
  const i = values.indexOf(value)
  if (i === -1) values.push(value)
  else          values.splice(i, 1)
}

// Clear every selected value for a single filter.
export function clearFilter(key: FilterKey): void {
  state.filters[key] = []
}

export function resetFilters(): void {
  state.filters.lfi          = []
  state.filters.tpp          = []
  state.filters.month        = []
  state.filters.apiFamily    = []
  state.excludePartialMonths = true
}

export function setSection(id: string): void {
  state.activeSection = id
}

// Switch sector. LFI/TPP selections don't carry across sectors, so clear the
// filters, and fall back to the sector's first section if the active one isn't
// available there (e.g. leaving a Payments view for Insurance).
export function setSector(sector: Sector): void {
  if (state.sector === sector) return
  state.sector = sector
  resetFilters()
  if (!sectionInSector(state.activeSection, sector)) {
    state.activeSection = firstSectionOfSector(sector)
  }
}

export function toggleSidebar(): void {
  state.sidebarCollapsed = !state.sidebarCollapsed
}

// Wide union — chart components narrow at the call site via the `dataSource`
// discriminator.
export type AnyRow = ApiRow | PaymentRow | PaymentBandRow | AuthRow

export function dataForSource(source: DataSource): AnyRow[] {
  switch (source) {
    case 'api':             return filteredApiData.value
    case 'api-success':     return filteredSuccessApiData.value
    case 'payment':         return filteredPaymentData.value
    case 'payment-success': return filteredSuccessPaymentData.value
    case 'payment-all':     return filteredAllPaymentData.value
    case 'payment-size':    return filteredPaymentBandData.value
    case 'rt':              return filteredRtData.value
    case 'auth':            return filteredAuthData.value
  }
}
