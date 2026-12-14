<route lang="yaml">
meta:
  title: 'OFP-023 · Forward only three validated TPP request headers to LFIs'
</route>

<script setup lang="ts">
// Bespoke detail page for OFP-023. Hand-authored (not rendered from the
// proposals data array), laid out like OFP-022: a short Background, the options
// considered, one section for each of the proposal's three points — what the LFI
// receives, the patterns, and Delegated SCA — then Technical changes, Questions,
// Pros and Cons.
//
// Scope is the `requestHeaders` object that Ozone Connect and the API Hub
// Consent Manager define as "the entire set of HTTP request headers that was
// received by Ozone from the TPP". V2.2 closes it to three validated values.
import { ref, computed, onMounted, watch, type Component } from 'vue'
import { useHead } from '@unhead/vue'
import { type Proposal, type Stance, type Status, type Priority, deriveStatus, PRIORITY } from '@/data/proposals'
import { useProposals } from '@/composables/useProposals'
import PvVotePanel from '@/components/proposals/PvVotePanel.vue'
import PvStatusPill from '@/components/proposals/PvStatusPill.vue'
import PvProposalTabs from '@/components/proposals/PvProposalTabs.vue'

// Per-page link-preview override: a tailored title + description so a shared
// link to this proposal reads as the proposal itself, not the site default.
// (og:image is inherited from the branded site default in App.vue.) Later meta
// of the same property/name wins under Unhead's dedupe.
const OG_TITLE = 'OFP-023 · Forward only three validated TPP request headers to LFIs'
const OG_DESCRIPTION =
  'In V2.2 the API Hub stops passing the TPP’s HTTP headers through to LFIs. requestHeaders carries only x-idempotency-key, x-fapi-customer-ip-address and x-fapi-auth-date, each validated by the API Hub against a defined pattern. Every other header stops at the API Hub, so a TPP no longer needs a different header set for each LFI.'
useHead({
  title: OG_TITLE,
  meta: [
    { property: 'og:title', content: `${OG_TITLE} | UAE Open Finance` },
    { property: 'og:description', content: OG_DESCRIPTION },
    { name: 'twitter:description', content: OG_DESCRIPTION },
  ],
})

const meta = {
  id: 'OFP-023',
  proposedBy: 'Nebras',
  author: 'Thomas Catchpole',
  // Fallbacks shown until the API responds (and during the static build). The
  // live status/priority/dates are sourced from the API — see syncFromApi().
  opened: '11 Dec 2026',
  closes: '18 Dec 2026',
  priority: 'high' as Priority,
  version: 'V2.2',
}

const LFI = '/tech/lfi-api-hub/v2.2-rc2'
const LFI_SI = `${LFI}/banking/service-initiation`
const LFI_CM = `${LFI}/api-hub/consent-manager/open-api`
const TPP_SI = '/tech/tpp-standards/v2.2-rc2/banking/service-initiation'
const KB_HEADERS = '/knowledge-base/articles/request-headers'
const KB_IDEMPOTENCY = '/knowledge-base/articles/payment-idempotency'
const OC_SPEC = '/openapi/v2.2-rc2/ozone-connect/uae-ozone-connect-bank-service-initiation-openapi.yaml'

// The questions asked alongside the vote. These are ALSO held in the proposals
// API (the `questions` column) — that is where the vote form reads them from,
// and where the answers are stored. Kept here so they are readable on the page
// before anyone opens the vote panel; the two MUST stay in step.
const questions = [
  {
    who: 'LFIs · What you read today',
    q: 'Does your LFI read any key from requestHeaders today other than x-idempotency-key, x-fapi-customer-ip-address and x-fapi-auth-date? If so, which keys, and what for?',
    why: 'Anything not on the list stops at the API Hub in V2.2. A key an LFI depends on must either be added, with a pattern, or be sourced from somewhere else.',
  },
  {
    who: 'x-customer-user-agent',
    q: 'Should x-customer-user-agent stay out of requestHeaders, as proposed, or be forwarded with a restricted pattern (printable ASCII, at most 256 characters)?',
    why: 'A user agent is free text, so no pattern can make it as safe as the other three. The TPP can send the same information to the LFI, encrypted, in Risk.DebtorIndicators.BrowserInformation.UserAgent.',
  },
  {
    who: 'TPPs · Idempotency keys',
    q: 'Do you generate x-idempotency-key values with characters other than letters, digits, hyphen (-), full stop (.), underscore (_) and tilde (~)?',
    why: 'Today’s pattern allows any character other than whitespace. The proposed pattern allows only the unreserved characters of RFC 3986, so a TPP that uses any other character must change how it generates keys.',
  },
]

const pros = [
  'A TPP no longer needs a different header set for each LFI: any header outside the three stops at the API Hub.',
  'No LFI needs a firewall change. The three values stay in the body, as today, and each is limited to letters, digits and a few separators, so none can carry markup, quotes or script.',
  'Nothing an LFI rule uses today is lost, and the Repeated x-idempotency-key rule is unchanged.',
  'The Standards state exactly which TPP values reach an LFI, and in what format, in place of an untyped object.',
  'Headers added by the TPP’s HTTP client or infrastructure can no longer reach an LFI, or be stored in a Consent Manager record.',
  'The API Hub checks the Delegated SCA headers once, so a TPP gets the same answer from every LFI.',
]

const cons = [
  'V2.2 only: LFIs on V2.1 keep receiving the full header set until they move to V2.2.',
  'Once V2.2 is live, the API Hub rejects any idempotency key, IP address or interaction ID that does not match its new pattern, until the TPP changes it.',
  'An LFI that reads any other key from requestHeaders today, such as x-customer-user-agent or x-fapi-interaction-id, must switch to the Risk block or to o3-caller-interaction-id.',
  'The API Hub must build the filtering (on capture and on read), the new pattern checks and the Delegated SCA header check.',
  'A pattern cannot fully validate an IPv6 address. An implementation that relies on the OpenAPI pattern alone accepts some malformed values, though only ones made of the permitted characters.',
  'x-fapi-auth-date keeps accepting UTC, which RFC 7231 does not allow, so as not to break TPPs that followed the Standards’ own example.',
]

// The proposed definitions — rendered in the Point 2 section. String.raw keeps
// the regex backslashes intact.
const patternsExample = String.raw`# Standards     - every specification that defines the header (TPP-facing)
# Ozone Connect - the same key inside requestHeaders (LFI-facing)

x-idempotency-key:            # today: maxLength 40, pattern ^(\S*)$
  type: string
  pattern: ^[A-Za-z0-9._~-]{1,40}$

x-fapi-auth-date:             # today: \d{2} for day, hour, minute and second
  type: string
  pattern: ^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), (0[1-9]|[12][0-9]|3[01]) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [0-9]{4} ([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9] (GMT|UTC)$

x-fapi-customer-ip-address:   # today: no pattern
  type: string
  maxLength: 45
  anyOf:
    - format: ipv4
      pattern: ^((25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])$
    - format: ipv6
      pattern: ^[0-9A-Fa-f:.]{2,45}$

# Not in requestHeaders. Reaches every Ozone Connect call as o3-caller-interaction-id.
x-fapi-interaction-id:        # today: no pattern
  type: string
  pattern: ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`

// What the LFI's Ozone Connect POST /payments receives, before and after.
const beforeAfterExample = `// Today: whatever the TPP sent, untyped
"requestHeaders": { ...every header the TPP sent... }

// V2.2: closed (additionalProperties: false)
"requestHeaders": {
  "x-idempotency-key": "5b0c7e9a-2f41-4c55-9d1e-7a3f0c2b8e64",
  "x-fapi-auth-date": "Fri, 18 Dec 2026 10:14:05 GMT",
  "x-fapi-customer-ip-address": "203.0.113.42"
}`

// ─── Voting ─────────────────────────────────────────────────────────────────
// Live tally + vote submission are backed by the proposals API (D1) via
// useProposals. PvVotePanel takes a Proposal-shaped object; only id/status/
// closes are read by the panel, the rest come from `meta` above.
const { myVotes, setVote, submitVote, hydrate, loadOne, loadMe, metaById } = useProposals()

// The proposal's live metadata from the API (dates, priority). Drives the hero
// status pill, priority tag, and the Opened/Closes strip — falling back to the
// static values in `meta` until the API responds (and for the static build).
const apiMeta = computed(() => metaById.value[meta.id])

const closesIn = ref('')
const status = ref<Status>('draft')
const priority = ref<Priority>(meta.priority)
const openedDisplay = ref(meta.opened)
const closesDisplay = ref(meta.closes)
const versionDisplay = ref(meta.version)

const priorityLabel = computed(() => PRIORITY[priority.value]?.label ?? PRIORITY.medium.label)

// Voting has finished: swap the "Cast your vote" CTA for a closed treatment and
// let the tally show through (the draft state keeps its frosted cover below).
const isClosed = computed(() => status.value === 'closed')

// Optional companion partials, authored per proposal and co-located with this
// page (outcome.vue / feedback.vue). Their presence drives the layout: an
// Outcome switches a closed proposal to the tabbed view; Feedback is appended
// under the vote panel. When neither exists the page renders exactly as before.
const outcomeMods = import.meta.glob('./outcome.vue', { eager: true }) as Record<string, { default: Component }>
const feedbackMods = import.meta.glob('./feedback.vue', { eager: true }) as Record<string, { default: Component }>
const OutcomePartial = Object.values(outcomeMods)[0]?.default ?? null
const FeedbackPartial = Object.values(feedbackMods)[0]?.default ?? null

// Tabs appear only once voting has closed AND an Outcome has been written.
const showTabs = computed(() => isClosed.value && !!OutcomePartial)

const proposal = computed<Proposal>(() => ({
  id: meta.id,
  title: 'Forward only three validated TPP request headers to LFIs',
  summary: '',
  category: '',
  priority: priority.value,
  status: status.value,
  author: { org: meta.proposedBy, person: meta.author },
  opened: openedDisplay.value,
  closes: closesDisplay.value,
  closesIn: closesIn.value,
  body: [],
  questions: apiMeta.value?.questions ?? [],
  version: versionDisplay.value,
}))

const myVote = computed(() => myVotes.value[meta.id])
const submitError = ref('')

function onVote(stance: Stance | null): void {
  submitError.value = ''
  setVote(meta.id, stance)
}

async function onSubmit(detail: { comment: string; answers: string[] }): Promise<void> {
  if (!myVote.value) return
  submitError.value = ''
  const result = await submitVote(meta.id, { stance: myVote.value.stance, comment: detail.comment, answers: detail.answers })
  if (!result.ok) submitError.value = result.message ?? 'Could not record your vote.'
}

// Convert a display date ('3 Jul 2026') to ISO 'YYYY-MM-DD' for status/countdown.
function toISO(display: string): string {
  const d = new Date(display)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}

// Relative countdown for the panel's "closes" line.
function daysLeft(iso: string): string {
  if (!iso) return ''
  const days = Math.ceil((new Date(`${iso}T23:59:59Z`).getTime() - Date.now()) / 86_400_000)
  if (days < 0) return 'Closed'
  if (days === 0) return 'Closing today'
  if (days === 1) return '1 day left'
  return `${days} days left`
}

// Format an ISO date ('2026-11-19') as the strip's display form ('19 Nov 2026').
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function fmtDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

// Derive status / countdown / priority / dates from the API metadata when it has
// loaded, otherwise from the static fallbacks in `meta`. Run on the client only
// (onMounted + a watch on apiMeta) so the static build and first client render
// agree on the defaults, avoiding a hydration mismatch.
function syncFromApi(): void {
  const m = apiMeta.value
  const openedISO = m?.opened || toISO(meta.opened)
  const closesISO = m?.closes || toISO(meta.closes)
  status.value = deriveStatus(openedISO, closesISO)
  closesIn.value = daysLeft(closesISO)
  priority.value = (m?.priority as Priority) || meta.priority
  openedDisplay.value = m?.opened ? fmtDate(m.opened) : meta.opened
  closesDisplay.value = m?.closes ? fmtDate(m.closes) : meta.closes
  versionDisplay.value = m?.version || meta.version
}

watch(apiMeta, syncFromApi)

onMounted(() => {
  hydrate()
  void loadOne(meta.id)
  void loadMe()
  syncFromApi()
  if (typeof window !== 'undefined') window.scrollTo(0, 0)
})
</script>

<template>
  <div class="ofp">
    <!-- ═══════════════════════════════════════════════════════════════════
         HERO
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-hero">
      <div class="ofp-hero__inner">
        <RouterLink to="/proposals/" class="ofp__back">
          <span class="ofp__back-arrow">&larr;</span> All proposals
        </RouterLink>

        <div class="ofp__meta-row">
          <span class="ofp__id">{{ meta.id }}</span>
          <span class="ofp__divider" />
          <PvStatusPill :status="status" />
          <span class="ofp__tag ofp__tag--priority">{{ priorityLabel }}</span>
        </div>

        <h1 class="ofp__title">Forward only three validated TPP request headers to LFIs</h1>
        <p class="ofp__summary">
          In V2.2 the API Hub <strong>stops passing the TPP&rsquo;s HTTP headers through</strong> to LFIs.
          <code>requestHeaders</code> carries <strong>only</strong> <code>x-idempotency-key</code>,
          <code>x-fapi-customer-ip-address</code> and <code>x-fapi-auth-date</code>, each
          <strong>validated by the API Hub</strong> against a defined pattern. Every other header stops at the
          API Hub, so a TPP no longer needs a different header set for each LFI, and no LFI needs a firewall
          change.
        </p>

        <div class="ofp__strip">
          <div class="ofp__strip-item">
            <div class="ofp__strip-key">Proposed by</div>
            <div class="ofp__strip-val">{{ meta.proposedBy }}</div>
          </div>
          <div class="ofp__strip-item">
            <div class="ofp__strip-key">Author</div>
            <div class="ofp__strip-val">{{ meta.author }}</div>
          </div>
          <div class="ofp__strip-item">
            <div class="ofp__strip-key">Target</div>
            <div class="ofp__strip-val">{{ versionDisplay }}</div>
          </div>
          <div class="ofp__strip-item">
            <div class="ofp__strip-key">Opened</div>
            <div class="ofp__strip-val">{{ openedDisplay }}</div>
          </div>
          <div class="ofp__strip-item">
            <div class="ofp__strip-key">Closes</div>
            <div class="ofp__strip-val">{{ closesDisplay }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         DECISION · once closed with an Outcome, this whole region becomes tabs.
    ═══════════════════════════════════════════════════════════════════ -->
    <PvProposalTabs :tabbed="showTabs">
      <template #outcome>
        <component :is="OutcomePartial" />
      </template>

      <template #votes>
    <!-- ─── CAST YOUR VOTE ─── -->
    <section class="ofp-band ofp-band--white ofp-vote-wrap">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> Decision</div>
          <h2 class="ofp-band__title">{{ isClosed ? 'Voting is now closed' : 'Cast your vote' }}</h2>
          <p v-if="isClosed" class="ofp-band__lede">
            The voting period has ended. The votes cast are shown below.
          </p>
          <p v-else class="ofp-band__lede">
            Sign in with the Trust Framework to vote &mdash; For, Against, or Abstain &mdash; recorded in
            the open with your reasoning. Your organisation and name come from your directory profile, and
            each person may vote once. <strong>Three questions are attached to this vote</strong> &mdash;
            set out in section 07 below. They ask which keys LFIs read today, whether
            <code>x-customer-user-agent</code> should be forwarded, and which characters TPPs use in
            idempotency keys.
          </p>
        </div>
        <PvVotePanel :proposal="proposal" :my-vote="myVote" @vote="onVote" @submit="onSubmit" />
        <p v-if="submitError && status === 'open'" class="ofp-vote-error" role="alert">{{ submitError }}</p>
      </div>

      <!-- Before voting opens, frost over the whole white block. Once voting has
           closed the cover is dropped so the tally shows through. -->
      <div v-if="status === 'draft'" class="ofp-vote-cover" aria-hidden="false">
        <div class="ofp-vote-cover__card">
          <div class="ofp-vote-cover__label">Voting not yet open</div>
          <div class="ofp-vote-cover__msg">Voting opens {{ openedDisplay }}</div>
        </div>
      </div>
    </section>

        <!-- Feedback: appended under the vote panel once voting has closed, when a
             feedback partial has been authored (else just the vote panel shows). -->
        <component :is="FeedbackPartial" v-if="FeedbackPartial && isClosed" />
      </template>

      <template #proposal>
    <!-- ═══════════════════════════════════════════════════════════════════
         01 · BACKGROUND
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--cream ofp-band--seam">
      <span class="ofp-seam-label">The proposal</span>
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 01 &middot; Background</div>
          <h2 class="ofp-band__title">Every header the TPP sends reaches the LFI</h2>
          <p class="ofp-band__lede">
            Ozone Connect defines <code>requestHeaders</code> as &ldquo;the entire set of HTTP request headers
            that was received by Ozone from the TPP&rdquo;. It is a required, untyped object in the body of
            seven calls the API Hub makes to an LFI, and in the Consent Manager records an LFI reads.
          </p>
        </div>

        <div class="ofp-prose">
          <div class="ofp-table-wrap ofp-table-wrap--wide">
            <table class="ofp-table">
              <thead>
                <tr><th>Specification</th><th>Where <code>requestHeaders</code> appears</th></tr>
              </thead>
              <tbody>
                <tr>
                  <th>Ozone Connect &middot; Bank Service Initiation</th>
                  <td>
                    <RouterLink :to="`${LFI_SI}/open-api/payments`"><code>POST /payments</code></RouterLink>,
                    <RouterLink :to="`${LFI_SI}/domestic-payments/bulk-batch-payments/open-api/bulk-payments`"><code>POST /bulk-payments</code></RouterLink>
                    (new in V2.2)
                  </td>
                </tr>
                <tr>
                  <th>Ozone Connect &middot; Consent Events and Actions</th>
                  <td>
                    <RouterLink :to="`${LFI}/consent-events/open-api/event-op`"><code>POST /consent/event/{operation}</code></RouterLink>,
                    <code>POST /consent/action/augment</code>,
                    <RouterLink :to="`${LFI}/consent-events/open-api/validate`"><code>POST /consent/action/validate</code></RouterLink>
                  </td>
                </tr>
                <tr>
                  <th>Ozone Connect &middot; CAAP Operations</th>
                  <td>
                    <code>POST /consent/actions/augment</code>,
                    <RouterLink :to="`${LFI}/caap/open-api/consent-actions-validate`"><code>POST /consent/actions/validate</code></RouterLink>
                  </td>
                </tr>
                <tr>
                  <th>API Hub &middot; Consent Manager</th>
                  <td>
                    Every consent returned by
                    <RouterLink :to="`${LFI_CM}/consents-consentId`"><code>GET /consents/{consentId}</code></RouterLink>
                    and the other consent queries, and every entry of
                    <RouterLink :to="`${LFI_CM}/payment-log`"><code>GET /payment-log</code></RouterLink>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p>
            So whatever the TPP&rsquo;s HTTP client, gateway or CDN adds to a request arrives in a JSON body at
            the LFI, alongside the headers the Standards define. Each LFI inspects those bodies with its own
            firewall and validation rules, and the rules differ from one LFI to the next. In production, headers
            accepted by one LFI have been rejected by another, and TPPs have found no single set of headers that
            works across the ecosystem. Nothing in the Standards says which headers are safe to send.
          </p>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         02 · OPTIONS CONSIDERED
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--white">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 02 &middot; Options considered</div>
          <h2 class="ofp-band__title">Two options, and the one proposed</h2>
        </div>

        <div class="ofp-table-wrap ofp-table-wrap--wide">
          <table class="ofp-table">
            <thead>
              <tr><th>Option</th><th>What it means</th><th>Assessment</th></tr>
            </thead>
            <tbody>
              <tr>
                <th>1 &middot; Remove <code>requestHeaders</code></th>
                <td>The API Hub validates the TPP&rsquo;s headers and passes none of them to the LFI.</td>
                <td>
                  LFIs lose <code>x-idempotency-key</code>, which the de-duplication rule of every payment type reads,
                  and the <code>x-fapi-auth-date</code> and <code>x-fapi-customer-ip-address</code> values that the
                  Delegated SCA rules check.
                </td>
              </tr>
              <tr>
                <th>2 &middot; A list of headers every LFI must accept</th>
                <td>The Standards list the HTTP headers a TPP may use, and every LFI must accept them.</td>
                <td>
                  Every LFI must change its firewall for a header set specific to Open Finance, and the Standards
                  take on the upkeep of headers &mdash; client, tracing, CDN &mdash; that are not specific to Open
                  Finance.
                </td>
              </tr>
              <tr class="is-changed">
                <th>Proposed &middot; Option 1, keeping three values</th>
                <td>
                  The API Hub passes on only the three header values that an LFI rule uses, each validated against a
                  pattern, and drops every other header.
                </td>
                <td>No firewall change at any LFI, and nothing an LFI rule relies on is lost.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         03 · POINT 1 · WHAT THE LFI RECEIVES
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--cream">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 03 &middot; Point 1 &middot; What the LFI receives</div>
          <h2 class="ofp-band__title">Three header values, and nothing else</h2>
          <p class="ofp-band__lede">
            <code>requestHeaders</code> stays where it is, but becomes a closed object: only the three headers
            below, under lower-case names, and only when the TPP sent them and they passed validation.
          </p>
        </div>

        <div class="ofp-prose">
          <div class="ofp-table-wrap ofp-table-wrap--wide">
            <table class="ofp-table">
              <thead>
                <tr><th>Header</th><th>In <code>requestHeaders</code></th><th>What the LFI uses it for</th></tr>
              </thead>
              <tbody>
                <tr>
                  <th><code>x-idempotency-key</code></th>
                  <td><code>POST /payments</code> and <code>POST /bulk-payments</code>. Always present.</td>
                  <td>
                    Recognising a TPP retry: the <em>Repeated <code>x-idempotency-key</code></em> rule of every
                    payment type, unchanged. See <RouterLink :to="KB_IDEMPOTENCY">Payment Idempotency</RouterLink>.
                  </td>
                </tr>
                <tr>
                  <th><code>x-fapi-customer-ip-address</code></th>
                  <td>Payments, and consent payloads. Present when the TPP sent it.</td>
                  <td>Fraud and risk checks. Delegated SCA (point 3).</td>
                </tr>
                <tr>
                  <th><code>x-fapi-auth-date</code></th>
                  <td>Payments, and consent payloads. Present when the TPP sent it.</td>
                  <td>Fraud and risk checks. Delegated SCA (point 3).</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="ofp-code">
            <div class="ofp-code__label">The LFI&rsquo;s Ozone Connect <code>POST /payments</code> request body (excerpt)</div>
            <pre class="ofp-code__pre">{{ beforeAfterExample }}</pre>
          </div>

          <div class="ofp-rules">
            <div class="ofp-rules__label">Proposed rules</div>
            <ul class="ofp-rules__list">
              <li>
                <strong>The API Hub forwards only these three.</strong> Every other header the TPP sends &mdash;
                including <code>authorization</code>, <code>x-customer-user-agent</code>, <code>x-consent-id</code>,
                <code>x-fapi-interaction-id</code>, and anything the TPP&rsquo;s HTTP client or infrastructure adds
                &mdash; stops at the API Hub. It does not appear in any Ozone Connect call or in any Consent Manager
                response.
              </li>
              <li>
                <strong>Two values still reach the LFI another way, as today.</strong>
                <code>x-fapi-interaction-id</code> arrives as the <code>o3-caller-interaction-id</code> header, and
                the consent named by <code>x-consent-id</code> arrives as <code>o3-consent-id</code>.
              </li>
              <li>
                <strong>The TPP MAY send other headers.</strong> The API Hub ignores them, so a TPP never needs a
                different header set for a different LFI.
              </li>
              <li>
                <strong>The LFI MUST accept</strong> a <code>requestHeaders</code> object holding any of the three
                headers in the format set out in point 2, and MUST NOT rely on any other key. It MUST NOT reject a
                request because either <code>x-fapi</code> header is absent: where one is mandatory, the API Hub
                enforces it (point 3).
              </li>
              <li>
                <strong>Consent Manager responses follow the same rule</strong>, including for consents and payments
                recorded before the change: the API Hub filters what it returns, not only what it stores.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         04 · POINT 2 · PATTERNS
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--white">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 04 &middot; Point 2 &middot; Patterns</div>
          <h2 class="ofp-band__title">A pattern for each, enforced by the API Hub</h2>
          <p class="ofp-band__lede">
            The same pattern applies to the TPP-facing header in the Standards and to the key in
            <code>requestHeaders</code>, so what the API Hub accepts is exactly what the LFI receives. Each pattern
            admits only letters, digits and a few separators.
          </p>
        </div>

        <div class="ofp-prose">
          <div class="ofp-code">
            <div class="ofp-code__label">Proposed definitions</div>
            <pre class="ofp-code__pre">{{ patternsExample }}</pre>
          </div>

          <div class="ofp-rules">
            <div class="ofp-rules__label">Proposed rules</div>
            <ul class="ofp-rules__list">
              <li>
                <strong>The API Hub rejects a value that fails its pattern</strong> with
                <code>400 Body.InvalidFormat</code>, the code the Delegated SCA rules use today. It does so on every
                endpoint where the Standards define the header &mdash; for example the TPP&rsquo;s
                <RouterLink :to="`${TPP_SI}/open-api/payments`"><code>POST /payments</code></RouterLink>
                &mdash; and before any call to the LFI.
              </li>
              <li>
                <strong>Where an endpoint does not define the header</strong>, the API Hub drops a value that fails
                the pattern instead of rejecting the request. <code>POST /par</code> defines none of the three.
              </li>
              <li>
                <strong>IPv6.</strong> The pattern limits the characters. The API Hub also parses the address and
                rejects one that does not parse. IPv4-mapped IPv6 addresses are accepted; a zone index or a port is
                not.
              </li>
              <li>
                <strong><code>x-fapi-auth-date</code> keeps <code>UTC</code></strong> alongside <code>GMT</code>.
                RFC 7231 allows only <code>GMT</code>, but the Standards&rsquo; own example uses <code>UTC</code>.
              </li>
              <li>
                <strong><code>x-fapi-interaction-id</code> gains a pattern too.</strong> It is not in
                <code>requestHeaders</code>, but it reaches every Ozone Connect call, Data Sharing included, as
                <code>o3-caller-interaction-id</code>, which today carries any value the TPP sends. The same pattern
                applies to <code>o3-caller-interaction-id</code>.
              </li>
              <li>
                <strong><code>x-fapi-customer-ip-address</code> also reaches the LFI as an HTTP header</strong> on
                <RouterLink :to="`${LFI}/banking/products-and-leads/open-api/products`"><code>GET /products</code></RouterLink>
                and
                <RouterLink :to="`${LFI}/banking/products-and-leads/open-api/leads`"><code>POST /leads</code></RouterLink>.
                The same pattern applies there.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         05 · POINT 3 · DELEGATED SCA
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--cream">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 05 &middot; Point 3 &middot; Delegated SCA</div>
          <h2 class="ofp-band__title">The API Hub checks the headers; the LFI checks the authentication</h2>
          <p class="ofp-band__lede">
            The
            <RouterLink :to="`${LFI_SI}/domestic-payments/multi-payments/delegated-sca/requirements`">Delegated SCA Payment Execution rules</RouterLink>
            check the User&rsquo;s authentication in three places. With this proposal, the API Hub takes the two
            header checks and the LFI keeps the one that carries the evidence.
          </p>
        </div>

        <div class="ofp-prose">
          <div class="ofp-table-wrap ofp-table-wrap--wide">
            <table class="ofp-table">
              <thead>
                <tr><th>LFI rule today</th><th>What it checks</th><th>With this proposal</th></tr>
              </thead>
              <tbody>
                <tr>
                  <th>3 &middot; <code>Risk.DebtorIndicators.Authentication</code></th>
                  <td>
                    <code>ChallengeOutcome</code> is <code>Pass</code>, <code>AuthenticationFlow</code> is
                    <code>MFA</code>, at least two factors are used, and <code>ChallengeDateTime</code> is recent.
                    The block is inside the payment PII, encrypted to the LFI.
                  </td>
                  <td>Unchanged, and stays with the LFI. The API Hub cannot read the PII.</td>
                </tr>
                <tr class="is-changed">
                  <th>4 &middot; <code>x-fapi-auth-date</code></th>
                  <td>Present, and a valid HTTP-date.</td>
                  <td>Checked by the API Hub. The LFI rule is withdrawn.</td>
                </tr>
                <tr class="is-changed">
                  <th>5 &middot; <code>x-fapi-customer-ip-address</code></th>
                  <td>Present, and a valid IPv4 or IPv6 address.</td>
                  <td>Checked by the API Hub. The LFI rule is withdrawn.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="ofp-rules">
            <div class="ofp-rules__label">Proposed rules</div>
            <ul class="ofp-rules__list">
              <li>
                <strong>The API Hub enforces both headers.</strong> For a consent whose
                <code>ControlParameters.IsDelegatedAuthentication</code> is <code>true</code>, the API Hub rejects
                <code>POST /payments</code> with <code>400 Body.InvalidFormat</code> when
                <code>x-fapi-auth-date</code> or <code>x-fapi-customer-ip-address</code> is absent or fails its
                pattern, and does not call the LFI.
              </li>
              <li>
                <strong>The LFI&rsquo;s rules 4 and 5 are withdrawn.</strong> Both values are always present in
                <code>requestHeaders</code> for a Delegated SCA payment, and the LFI MAY use them in its own fraud
                and risk checks.
              </li>
              <li>
                <strong>The timing check stays with the LFI</strong>, on <code>ChallengeDateTime</code>. It is the
                time of the SCA challenge itself and is encrypted to the LFI, whereas <code>x-fapi-auth-date</code>
                is the time the User last logged in with the TPP.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         06 · TECHNICAL CHANGES
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--white">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 06 &middot; Technical changes</div>
          <h2 class="ofp-band__title">What changes</h2>
          <p class="ofp-band__lede">All in V2.2. V2.1 is unchanged.</p>
        </div>

        <div class="ofp-changes">
          <div class="ofp-change">
            <div class="ofp-change__label">01 &middot; Standards &mdash; header patterns</div>
            <p>
              <code>uae-bank-initiation-openapi.yaml</code> takes all four patterns. Every other Standards
              specification that defines an <code>x-fapi</code> header &mdash; Account Information, Confirmation of
              Payee, Insurance, Products, FX and Account Opening &mdash; takes the same pattern for it. Each header&rsquo;s
              description says whether its value reaches the LFI.
            </p>
          </div>

          <div class="ofp-change">
            <div class="ofp-change__label">02 &middot; Ozone Connect &mdash; <code>requestHeaders</code> closed</div>
            <p>
              In <a :href="OC_SPEC"><code>uae-ozone-connect-bank-service-initiation-openapi.yaml</code></a>,
              <code>PaymentRequestHeaders</code> (used by <code>POST /payments</code> and
              <code>POST /bulk-payments</code>) gains <code>additionalProperties: false</code> and the three
              properties, with <code>x-idempotency-key</code> required. In the Consent Events and Actions and the
              CAAP Operations specifications, <code>requestHeaders</code> on consent payloads is closed to the two
              <code>x-fapi</code> properties. <code>requestHeaders</code> stays required everywhere, so a parser
              that expects it keeps working; on a consent payload it may be empty. <code>o3-caller-interaction-id</code>
              and the Products <code>x-fapi-customer-ip-address</code> header take their patterns.
            </p>
          </div>

          <div class="ofp-change">
            <div class="ofp-change__label">03 &middot; API Hub &mdash; Consent Manager and behaviour</div>
            <p>
              The Consent Manager specification closes <code>requestHeaders</code> on consents and on
              <code>GET /payment-log</code> entries in the same way. The API Hub validates the four headers, filters
              what it stores and what it returns, and enforces the Delegated SCA headers.
            </p>
          </div>

          <div class="ofp-change">
            <div class="ofp-change__label">04 &middot; Requirements, guides and Knowledge Base &mdash; updated</div>
            <p>
              Delegated SCA rules 4 and 5 are withdrawn from the LFI requirements. The <em>Repeated
              <code>x-idempotency-key</code></em> rule is unchanged. The LFI API guides&rsquo;
              <code>requestHeaders</code> descriptions and examples are corrected: today&rsquo;s examples show
              <code>o3-*</code> keys inside <code>requestHeaders</code>. The TPP requirements state the patterns and
              that no other header is forwarded. The articles
              <RouterLink :to="KB_HEADERS">Request Headers</RouterLink> and
              <RouterLink :to="KB_IDEMPOTENCY">Payment Idempotency</RouterLink> are updated to match.
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         07 · QUESTIONS ATTACHED TO THIS VOTE
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--cream">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 07 &middot; Questions</div>
          <h2 class="ofp-band__title">Three questions, asked with the vote</h2>
          <p class="ofp-band__lede">
            Each appears as an optional box when you confirm your vote.
          </p>
        </div>
        <div class="ofp-prose">
          <div class="ofp-changes">
            <div v-for="(item, i) in questions" :key="i" class="ofp-change">
              <div class="ofp-change__label">{{ String(i + 1).padStart(2, '0') }} &middot; {{ item.who }}</div>
              <p><strong>{{ item.q }}</strong></p>
              <p>{{ item.why }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         08 · PROS
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--white">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 08 &middot; Pros</div>
          <h2 class="ofp-band__title">What it gives</h2>
        </div>
        <ul class="ofp-pros">
          <li v-for="(p, i) in pros" :key="i" class="ofp-pros__item">
            <span class="ofp-pros__glyph">&check;</span>
            <span>{{ p }}</span>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════
         09 · CONS
    ═══════════════════════════════════════════════════════════════════ -->
    <section class="ofp-band ofp-band--cream">
      <div class="ofp-band__inner">
        <div class="ofp-band__head">
          <div class="ofp-band__eyebrow"><span class="ofp-band__eyebrow-dash" /> 09 &middot; Cons</div>
          <h2 class="ofp-band__title">What it costs</h2>
        </div>
        <ul class="ofp-cons">
          <li v-for="(c, i) in cons" :key="i" class="ofp-cons__item">
            <span class="ofp-cons__glyph">&times;</span>
            <span>{{ c }}</span>
          </li>
        </ul>
      </div>
    </section>
      </template>
    </PvProposalTabs>

  </div>
</template>
<style scoped>
.ofp {
  background: var(--at-bg-cream);
  color: var(--at-navy-deep);
  font-family: var(--at-sans);
}

/* ─── Hero ──────────────────────────────────────────────────────────────── */
.ofp-hero {
  background: var(--at-bg-cream);
  border-bottom: 1px solid var(--at-grid-line);
}

.ofp-hero__inner {
  max-width: var(--at-page-max);
  margin: 0 auto;
  padding: 2.75rem 2rem 3rem;
}

.ofp__back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--at-mono);
  font-size: 0.66rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--at-mute-2);
  font-weight: 600;
  text-decoration: none;
  margin-bottom: 2rem;
  transition: color 0.15s ease;
}

.ofp__back:hover { color: var(--at-navy-deep); }
.ofp__back-arrow { transition: transform 0.15s ease; }
.ofp__back:hover .ofp__back-arrow { transform: translateX(-3px); }

.ofp__meta-row {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}

.ofp__id {
  font-family: var(--at-mono);
  font-size: 12px;
  color: var(--at-navy);
  font-weight: 600;
  letter-spacing: 0.06em;
}

.ofp__divider { width: 1px; height: 14px; background: var(--at-grid-line); }

.ofp__tag {
  font-family: var(--at-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-weight: 600;
  padding: 4px 9px;
  border: 1px solid var(--at-grid-line);
}

.ofp__tag--priority { color: var(--at-gold); }

.ofp__title {
  font-family: var(--at-serif);
  font-size: clamp(2.25rem, 4.5vw, 3.25rem);
  font-weight: 600;
  letter-spacing: -0.035em;
  line-height: 1.04;
  margin: 0;
  color: var(--at-navy-deep);
  max-width: 880px;
  text-wrap: balance;
}

.ofp__summary {
  font-size: 19px;
  line-height: 1.55;
  color: var(--at-navy);
  opacity: 0.8;
  max-width: 740px;
  margin: 22px 0 0;
}

.ofp__summary code {
  font-family: var(--at-mono);
  font-size: 0.84em;
  background: var(--at-bg-paper);
  border: 1px solid var(--at-grid-line);
  padding: 1px 5px;
  color: var(--at-navy-deep);
}

.ofp__summary a {
  color: var(--at-teal-deep, #008b78);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.ofp__summary a:hover { color: var(--at-navy-deep); }

.ofp__strip {
  display: flex;
  gap: 36px;
  flex-wrap: wrap;
  margin-top: 30px;
  padding-top: 22px;
  border-top: 1px solid var(--at-grid-line);
}

.ofp__strip-key {
  font-family: var(--at-mono);
  font-size: 9px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--at-navy);
  opacity: 0.5;
  margin-bottom: 5px;
}

.ofp__strip-val { font-size: 14px; color: var(--at-navy-deep); font-weight: 500; }

/* ─── Bands ─────────────────────────────────────────────────────────────── */
.ofp-band { padding: 3.5rem 0 4rem; border-top: 1px solid var(--at-grid-line); }
.ofp-band--white { background: var(--at-surface); }
.ofp-band--cream { background: var(--at-bg-cream); }

/* "The proposal" marker centred on the colour-change seam at the top of the
   proposal section. It straddles the band's top border (the white→cream line). */
.ofp-band--seam { position: relative; }

.ofp-seam-label {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translate(-50%, -50%);
  background: var(--at-navy-deep);
  color: #fff;
  font-family: var(--at-mono);
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  font-weight: 600;
  padding: 7px 18px;
  white-space: nowrap;
  z-index: 4;
}

.ofp-band__inner {
  max-width: var(--at-page-max);
  margin: 0 auto;
  padding: 0 2rem;
}

.ofp-band__head { max-width: 52rem; margin-bottom: 2rem; }

.ofp-band__eyebrow {
  font-family: var(--at-mono);
  font-size: 0.66rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--at-teal);
  margin-bottom: 1.1rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-weight: 600;
}

.ofp-band__eyebrow-dash { width: 24px; height: 1px; background: currentColor; }

.ofp-band__title {
  font-family: var(--at-serif);
  font-size: clamp(1.9rem, 3.6vw, 2.5rem);
  font-weight: 500;
  letter-spacing: -0.025em;
  line-height: 1.06;
  margin: 0;
  color: var(--at-navy-deep);
}

/* Inline code inside a serif heading — keep it monospaced but sized to the
   heading rather than boxed like body code. */
.ofp-band__title code {
  font-family: var(--at-mono);
  font-size: 0.78em;
  letter-spacing: -0.01em;
}

.ofp-band__lede {
  font-family: var(--at-sans);
  font-size: 1rem;
  line-height: 1.65;
  color: var(--at-mute-2);
  margin: 1.1rem 0 0;
}

.ofp-band__lede code {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: var(--at-bg-paper);
  border: 1px solid var(--at-grid-line);
  padding: 1px 5px;
  color: var(--at-navy-deep);
}

.ofp-band__lede a {
  color: var(--at-teal-deep, #008b78);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* ─── Callout (Agreed in OFP-001, in Background) ────────────────────────── */
.ofp-callout {
  margin-top: 1.75rem;
  max-width: 52rem;
  border-left: 4px solid var(--at-teal);
  background: rgba(0, 194, 169, 0.06);
  padding: 20px 24px;
}

.ofp-callout__title {
  font-family: var(--at-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--at-teal);
  margin-bottom: 9px;
}

.ofp-callout__text {
  font-size: 15px;
  line-height: 1.6;
  color: var(--at-navy-deep);
  opacity: 0.92;
}

/* ─── Reference chips (links to OFP-001 and its schemas) ─────────────────── */
.ofp-ref {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 2rem;
  flex-wrap: wrap;
}

.ofp-ref__label {
  font-family: var(--at-mono);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--at-navy);
  opacity: 0.5;
}

.ofp-ref__chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--at-navy-deep);
  padding: 8px 14px;
  border: 1px solid var(--at-grid-line);
  background: var(--at-surface);
  font-weight: 500;
  text-decoration: none;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.ofp-ref__chip:hover {
  border-color: var(--at-teal);
  background: var(--at-bg-cream);
}

.ofp-ref__square { width: 6px; height: 6px; background: var(--at-teal); flex-shrink: 0; }

/* ─── Prose ─────────────────────────────────────────────────────────────── */
.ofp-prose { max-width: 52rem; }

.ofp-prose p {
  font-size: 16.5px;
  line-height: 1.72;
  color: var(--at-navy);
  margin: 0 0 20px;
  text-wrap: pretty;
}

.ofp-prose p:last-child { margin-bottom: 0; }
.ofp-prose strong { color: var(--at-navy-deep); font-weight: 600; }
.ofp-prose em { font-style: italic; }

.ofp-prose a {
  color: var(--at-teal-deep, #008b78);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.ofp-prose a:hover { color: var(--at-navy-deep); }

.ofp-prose code {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: var(--at-bg-paper);
  border: 1px solid var(--at-grid-line);
  padding: 1px 5px;
  color: var(--at-navy-deep);
}

/* ─── Tables (current and proposed formats) ─────────────────────────────── */
.ofp-table-wrap {
  overflow-x: auto;
  margin: 0 0 24px;
  border: 1px solid var(--at-grid-line);
  background: var(--at-surface);
}

.ofp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14.5px;
  line-height: 1.55;
  color: var(--at-navy);
}

.ofp-table th,
.ofp-table td {
  text-align: left;
  vertical-align: top;
  padding: 10px 14px;
  border-bottom: 1px solid var(--at-grid-line);
}

.ofp-table thead th {
  font-family: var(--at-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-weight: 600;
  color: var(--at-teal);
  background: var(--at-bg-cream);
}

.ofp-table tbody th { font-weight: 600; color: var(--at-navy-deep); white-space: nowrap; }
.ofp-table tbody tr:last-child th,
.ofp-table tbody tr:last-child td { border-bottom: none; }

.ofp-table code { white-space: nowrap; }

/* ─── Technical changes ─────────────────────────────────────────────────── */
.ofp-changes {
  max-width: 52rem;
  margin: 0 0 2.25rem;
  border: 1px solid var(--at-grid-line);
  border-top: 2px solid var(--at-teal);
  background: var(--at-surface);
}

.ofp-change {
  padding: 20px 24px;
  border-bottom: 1px solid var(--at-grid-line);
}

.ofp-change:last-child { border-bottom: none; }

.ofp-change__label {
  font-family: var(--at-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  font-weight: 600;
  color: var(--at-teal);
  margin-bottom: 10px;
}

.ofp-change p {
  font-size: 15.5px;
  line-height: 1.68;
  color: var(--at-navy);
  margin: 0;
  text-wrap: pretty;
}

.ofp-change p + p { margin-top: 12px; }

.ofp-change strong { color: var(--at-navy-deep); font-weight: 600; }
.ofp-change em { font-style: italic; }

.ofp-change code {
  font-family: var(--at-mono);
  font-size: 0.85em;
  background: var(--at-bg-paper);
  border: 1px solid var(--at-grid-line);
  padding: 1px 5px;
  color: var(--at-navy-deep);
}

.ofp-change a {
  color: var(--at-teal-deep, #008b78);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Inline code inside the mono label is unboxed (overrides .ofp-change code). */
.ofp-change__label code {
  font-size: 0.92em;
  color: var(--at-teal);
  background: none;
  border: none;
  padding: 0;
}

/* ─── Code blocks ───────────────────────────────────────────────────────── */
.ofp-code { margin: 0 0 20px; border: 1px solid var(--at-grid-line); }
.ofp-code:last-child { margin-bottom: 0; }

.ofp-code__label {
  font-family: var(--at-mono);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--at-navy);
  opacity: 0.6;
  padding: 10px 16px;
  border-bottom: 1px solid var(--at-grid-line);
  background: var(--at-bg-cream);
}

.ofp-code__pre {
  margin: 0;
  padding: 18px 20px;
  overflow-x: auto;
  background: var(--at-inverse-bg);
  font-family: var(--at-mono);
  font-size: 13px;
  line-height: 1.65;
  color: #d7e4f5;
  white-space: pre;
}

/* ─── Rules recap (proposed rules, in Scope and behaviour) ───────────────── */
.ofp-rules {
  max-width: 52rem;
  margin: 0 0 24px;
  border: 1px solid var(--at-grid-line);
  border-top: 2px solid var(--at-teal);
  background: var(--at-surface);
  padding: 20px 24px;
}

.ofp-rules__label {
  font-family: var(--at-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  font-weight: 600;
  color: var(--at-teal);
  margin-bottom: 12px;
}

.ofp-rules__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.ofp-rules__list li {
  position: relative;
  padding-left: 1.2rem;
  font-size: 15.5px;
  line-height: 1.68;
  color: var(--at-navy);
  margin-bottom: 10px;
}

.ofp-rules__list li:last-child { margin-bottom: 0; }

.ofp-rules__list li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.62em;
  width: 7px;
  height: 7px;
  background: var(--at-teal);
}

.ofp-rules__list strong { color: var(--at-navy-deep); font-weight: 600; }

.ofp-rules__list code {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: var(--at-bg-paper);
  border: 1px solid var(--at-grid-line);
  padding: 1px 5px;
  color: var(--at-navy-deep);
}

.ofp-rules__list a {
  color: var(--at-teal-deep, #008b78);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* ─── Pros ──────────────────────────────────────────────────────────────── */
.ofp-pros {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px 28px;
  max-width: 60rem;
}

.ofp-pros__item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 15.5px;
  line-height: 1.55;
  color: var(--at-navy);
}

.ofp-pros__glyph {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 194, 169, 0.14);
  color: var(--at-teal-deep, #008b78);
  font-size: 13px;
  font-weight: 700;
  margin-top: 1px;
}

/* ─── Cons (same layout as pros, red crosses) ───────────────────────────── */
.ofp-cons {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px 28px;
  max-width: 60rem;
}

.ofp-cons__item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 15.5px;
  line-height: 1.55;
  color: var(--at-navy);
}

.ofp-cons__glyph {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(166, 57, 31, 0.12);
  color: #a6391f;
  font-size: 13px;
  font-weight: 700;
  margin-top: 1px;
}

/* ─── Inline code in table cells (01, 03, 04) ───────────────────────────── */
/* Cells are rendered with v-html, which scoped styles do not reach without
   :deep(). */
.ofp-table td :deep(code),
.ofp-table th :deep(code) {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: var(--at-bg-paper);
  border: 1px solid var(--at-grid-line);
  padding: 1px 5px;
  color: var(--at-navy-deep);
}

.ofp-table :deep(strong) { color: var(--at-navy-deep); font-weight: 600; }

/* ─── Wide tables (01, 03, 04) ──────────────────────────────────────────── */
.ofp-table-wrap--wide { max-width: 72rem; }
.ofp-table-wrap--wide .ofp-table tbody th { white-space: normal; min-width: 11rem; }
.ofp-table tr.is-changed th,
.ofp-table tr.is-changed td { background: rgba(0, 194, 169, 0.07); }
.ofp-table code.ofp-wrap { white-space: normal; word-break: break-word; }
.ofp-table-wrap--wide .ofp-table td :deep(code) { white-space: normal; overflow-wrap: anywhere; }
.ofp-table thead :deep(code) {
  text-transform: none;
  letter-spacing: 0;
  background: none;
  border: none;
  padding: 0;
  color: inherit;
}

/* ─── Vote cover (shown when voting is not open) ─────────────────────────── */
/* The panel still renders underneath, frosted and non-interactive, so the
   section reads as "covered up" rather than missing. */
.ofp-vote-wrap { position: relative; }

.ofp-vote-cover {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: 2;
}

.ofp-vote-cover__card {
  position: relative;
  z-index: 3;
  text-align: center;
  background: var(--at-surface);
  border: 1px solid var(--at-grid-line);
  border-top: 3px solid var(--at-navy-deep);
  padding: 26px 34px;
  max-width: 28rem;
  box-shadow: 0 10px 30px rgba(0, 39, 127, 0.12);
}

.ofp-vote-cover__label {
  font-family: var(--at-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--at-gold);
  margin-bottom: 10px;
}

.ofp-vote-cover__msg {
  font-family: var(--at-serif);
  font-size: 22px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--at-navy-deep);
}

/* ─── Vote error ────────────────────────────────────────────────────────── */
.ofp-vote-error {
  margin: 16px 0 0;
  padding: 12px 16px;
  background: rgba(166, 57, 31, 0.08);
  border-left: 3px solid #a6391f;
  color: #a6391f;
  font-size: 13.5px;
  font-weight: 500;
}

/* ─── Responsive ────────────────────────────────────────────────────────── */
@media (max-width: 920px) {
  .ofp-hero__inner { padding: 2rem 1.25rem 2.25rem; }
  .ofp-band { padding: 2.5rem 0 3rem; }
  .ofp-band__inner { padding: 0 1.25rem; }
  .ofp-pros { grid-template-columns: 1fr; }
  .ofp-cons { grid-template-columns: 1fr; }
}

/* ─── Inline code and links in the callout and eyebrow (OFP-022) ────────── */
.ofp-callout__title code {
  font-size: 0.95em;
  text-transform: none;
  letter-spacing: 0;
}

.ofp-callout__text code {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: var(--at-bg-paper);
  border: 1px solid var(--at-grid-line);
  padding: 1px 5px;
  color: var(--at-navy-deep);
}

.ofp-callout__text a {
  color: var(--at-teal-deep, #008b78);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.ofp-callout__text a:hover { color: var(--at-navy-deep); }

.ofp-band__eyebrow code {
  font-family: var(--at-mono);
  text-transform: none;
  letter-spacing: 0.02em;
}

.ofp-rules__label code {
  font-size: 0.95em;
}

.ofp-table a {
  color: var(--at-teal-deep, #008b78);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.ofp-table a:hover { color: var(--at-navy-deep); }
</style>
