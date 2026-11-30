<route lang="yaml">
meta:
  title: Payments (Service Initiation)
  isIndex: true
</route>

<script setup lang="ts">
// Live-ecosystem mini-feed — TPPs that called payment endpoints in the last
// 30 days. Aligned with `/program/whats-live?family=payment&type=tpp`.
const { liveTpps, totalCount: totalTppCount, loadError } = useLiveTpps(['payment'], 4)

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')
}

interface CapSub { title: string; hint: string; url: string }
interface CapCard {
  tone: 'gold' | 'teal' | 'navy' | 'violet'
  category: string
  title: string
  desc: string
  url: string | null
  subs: CapSub[]
}

const SI_BASE = '/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation'

const DP_BASE = `${SI_BASE}/domestic-payments`
const PII_BASE = `${SI_BASE}/personal-identifiable-information`

// One card per top-level sidebar section. A card with sub-links has no url of
// its own: the card would otherwise be an <a> wrapping the sub-link <a>s.
const cards: CapCard[] = [
  {
    tone: 'gold',
    category: 'AED · UAE to UAE',
    title: 'Domestic Payments',
    desc: 'Payments in AED from a UAE bank account to a UAE bank account — single instant payments, multi-payment consents, Delegated SCA, and Bulk and Batch.',
    url: null,
    subs: [
      { title: 'Overview', hint: 'What a Domestic Payment is, and the payment types', url: `${DP_BASE}/` },
      { title: 'Single Instant Payment', hint: 'What your Ozone Connect endpoints must validate for a single payment', url: `${DP_BASE}/single-instant-payment/requirements` },
      { title: 'Multi Payments', hint: 'On-demand, periodic and defined-schedule consents, and Delegated SCA', url: `${DP_BASE}/#payment-types` },
      { title: 'Bulk and Batch Payments', hint: 'Many payments under one consent and one authorization', url: `${DP_BASE}/bulk-batch-payments/` },
      { title: 'Payment Rails and Status', hint: 'Rail selection, and how each outcome maps to a payment status', url: `${DP_BASE}/overview/payment-status` },
      { title: 'Payment Timing', hint: 'The status timeline your LFI MUST meet', url: `${DP_BASE}/overview/payment-timing` },
    ],
  },
  {
    tone: 'navy',
    category: 'Sensitive data',
    title: 'Personal Identifiable Information',
    desc: 'How the Debtor Account, Creditor and Risk information in a payment reaches your LFI encrypted, and how to read it.',
    url: null,
    subs: [
      { title: 'Overview', hint: 'Where PII is carried, and why the API Hub cannot read it', url: `${PII_BASE}/` },
      { title: 'Debtor Account', hint: 'When the TPP specifies the account, and when the User selects it', url: `${PII_BASE}/debtor-account` },
      { title: 'Creditor', hint: 'Single and multiple beneficiaries', url: `${PII_BASE}/creditor` },
      { title: 'How to Decrypt PII', hint: 'Decrypting the JWE and verifying its contents', url: `${PII_BASE}/api-guide/decrypt-pii` },
      { title: 'API Schemas', hint: 'The PII schemas for the consent and for payments', url: `${PII_BASE}/api-schema/pii-par` },
    ],
  },
  {
    tone: 'violet',
    category: 'Approval flow',
    title: 'Multi-Authorization',
    desc: 'Payment consents that need approval from more than one authorizer before payments can be made.',
    url: `${SI_BASE}/multi-authorization`,
    subs: [],
  },
  {
    tone: 'teal',
    category: 'Repayment',
    title: 'Refunds',
    desc: 'Returning the Debtor\'s payment account details after a payment, so that the TPP can refund the original payer.',
    url: null,
    subs: [
      { title: 'Requirements', hint: 'What your Ozone Connect endpoint must validate', url: `${SI_BASE}/refunds/requirements` },
      { title: 'API Guide', hint: 'End-to-end implementation walk-through', url: `${SI_BASE}/refunds/api-guide` },
    ],
  },
  {
    tone: 'navy',
    category: 'Endpoints',
    title: 'API Reference',
    desc: 'The Ozone Connect endpoints your LFI implements and the API Hub calls.',
    url: null,
    subs: [
      { title: 'POST /payments', hint: 'Create a Payment', url: `${SI_BASE}/open-api/payments` },
      { title: 'GET /payments/{PaymentId}', hint: 'Get a Payment by PaymentId', url: `${SI_BASE}/open-api/payments-PaymentId` },
      { title: 'GET /payment-consents/{ConsentId}/refund', hint: 'Retrieve account details for a refund', url: `${SI_BASE}/open-api/payment-consents-ConsentId-refund` },
    ],
  },
  {
    tone: 'teal',
    category: 'Data mapping',
    title: 'Field Mapping',
    desc: 'Each Ozone Connect field your LFI returns, the field the TPP receives for it, and the permission that exposes it.',
    url: null,
    subs: [
      { title: 'GET /payment-consents/{consentId}/refund', hint: 'Retrieve account details for a refund', url: `${SI_BASE}/field-mapping/payment-consents-ConsentId-refund` },
    ],
  },
]
</script>

<template>
  <div class="ed-landing">
    <section class="ed-landing__hero">
      <div class="ed-landing__inner">
        <div class="ed-landing__eyebrow">
          <span class="ed-landing__eyebrow-dash" />
          Banking · LFI capability
        </div>
        <h1 class="ed-landing__title">
          Payments (Service Initiation)
          <span class="ed-landing__read">2 min read</span>
        </h1>
        <p class="ed-landing__lede">The Payment Service Initiation capabilities allow customers to authorise payments at their LFI which a TPP then submits within the bounds of that authorisation. Payment types range from one-time instant payments through to long-running multi-payment consents with variable amounts, schedules, or delegated authentication.</p>
      </div>
    </section>

    <section class="ed-landing__role">
      <div class="ed-landing__inner">
        <div class="ed-landing__role-card">
          <div class="ed-landing__role-meta">
            <span class="ed-landing__role-tag">Access control</span>
            Required role
          </div>
          <div class="ed-landing__role-head">
            <span class="ed-landing__role-chip">BSIP</span>
            <h2 class="ed-landing__role-title">Bank Service Initiation Provider</h2>
          </div>
          <p class="ed-landing__role-body">Access to the Payment Service Initiation APIs requires TPPs to hold the <strong>BSIP</strong> role. The API Hub validates the role on every request before proxying it to the LFI. If the consent also includes data-sharing permissions (<code>ReadAccountsBasic</code>, <code>ReadAccountsDetail</code>, <code>ReadBalances</code>), TPPs additionally require the <strong>BDSP</strong> role.</p>
        </div>
        <div class="ed-landing__caps-head">
          <div class="ed-landing__caps-eyebrow">
            <span class="ed-landing__eyebrow-dash" />
            What's included
          </div>
        </div>
        <p class="ed-landing__role-body">Payments (Service Initiation) is organised into the sections below, each a top-level entry in the sidebar.</p>

        <h3 class="ed-landing__role-h3">Domestic Payments</h3>
        <p class="ed-landing__role-body">A <strong>Domestic Payment</strong> is a payment in UAE Dirham (<code>AED</code>) from a UAE bank account to a UAE bank account &mdash; it must meet both conditions. The section opens with an <a :href="`${DP_BASE}/`">overview</a> that sets out the definition and compares the payment types, then covers what your LFI must implement for each one: Single Instant Payment, the six multi-payment consent types, Delegated SCA, and Bulk and Batch Payments. Payment Rails and Status, and Payment Timing, apply to every Domestic Payment.</p>

        <h3 class="ed-landing__role-h3">Personal Identifiable Information</h3>
        <p class="ed-landing__role-body">Every payment carries PII about who is paying and who is being paid &mdash; the Creditor, the optional Debtor Account, and Risk indicators. PII reaches your LFI as an encrypted JWE that the API Hub passes through without inspection. The section covers the Debtor Account and Creditor, how to decrypt the PII and optionally verify the TPP&rsquo;s signature, and the PII schemas for the consent (Consent Manager) and for payments (Ozone Connect).</p>

        <h3 class="ed-landing__role-h3">Multi-Authorization</h3>
        <p class="ed-landing__role-body">Payment journeys that require more than one authorizer: how TPPs and LFIs coordinate multi-authorization for a payment consent, and how the consent lifecycle is reflected in API calls and responses.</p>

        <h3 class="ed-landing__role-h3">Refunds</h3>
        <p class="ed-landing__role-body">Returning the Debtor&rsquo;s payment account details from your Ozone Connect <a :href="`${SI_BASE}/open-api/payment-consents-ConsentId-refund`"><code>GET /payment-consents/{ConsentId}/refund</code></a> endpoint after a payment has been made. The TPP uses them to initiate a refund back to the original payer; the endpoint does not execute the refund itself.</p>

        <h3 class="ed-landing__role-h3">API Reference</h3>
        <p class="ed-landing__role-body">The Ozone Connect endpoints your LFI implements, which the API Hub calls after it has validated the TPP&rsquo;s token and consent: <code>POST /payments</code>, <code>GET /payments/{PaymentId}</code> and <code>GET /payment-consents/{ConsentId}/refund</code>. The <code>/bulk-payments</code> endpoints sit within Bulk and Batch Payments.</p>

        <h3 class="ed-landing__role-h3">Field Mapping</h3>
        <p class="ed-landing__role-body">One page per Ozone Connect endpoint: every field your LFI returns, the field the TPP receives for it, and the consent permission that exposes it. Service Initiation publishes the mapping for <code>GET /payment-consents/{consentId}/refund</code>.</p>
      </div>
    </section>

    <section class="ed-landing__live">
      <div class="ed-landing__inner">
        <div class="ed-landing__live-head">
          <div class="ed-landing__live-eyebrow">
            <span class="ed-landing__eyebrow-dash" />
            Live ecosystem
          </div>
          <h2 class="ed-landing__live-title">Who's initiating Payments</h2>
          <p class="ed-landing__live-sub">TPPs currently submitting payments across UAE Open Finance.</p>
        </div>

        <ClientOnly>
          <div v-if="liveTpps.length" class="ed-landing__live-grid">
            <a
              v-for="tpp in liveTpps"
              :key="tpp.name"
              class="ed-landing__tpp"
              :title="tpp.legalName"
              href="/program/whats-live?type=tpp&amp;family=payment"
            >
              <div class="ed-landing__tpp-logo">
                <img v-if="tpp.logoUri" :src="tpp.logoUri" :alt="tpp.legalName" />
                <span v-else class="ed-landing__tpp-initials">{{ initials(tpp.name) }}</span>
              </div>
              <div class="ed-landing__tpp-name">{{ tpp.name }}</div>
            </a>
            <a
              v-if="totalTppCount > liveTpps.length"
              class="ed-landing__tpp ed-landing__tpp--more"
              href="/program/whats-live?type=tpp&amp;family=payment"
              :title="`See all ${totalTppCount} TPPs`"
            >
              <span class="ed-landing__tpp-more-dots">&hellip;</span>
              <span class="ed-landing__tpp-more-label">+{{ totalTppCount - liveTpps.length }} more</span>
            </a>
          </div>
          <p v-else-if="loadError" class="ed-landing__live-empty">Live data is currently unavailable.</p>
          <p v-else class="ed-landing__live-empty">No TPPs are currently active for this capability.</p>

          <a
            v-if="totalTppCount > 0"
            class="ed-landing__live-cta"
            href="/program/whats-live?type=tpp&amp;family=payment"
          >
            <span v-if="totalTppCount > liveTpps.length">
              See all {{ totalTppCount }} TPPs in the live ecosystem
            </span>
            <span v-else>View in the live ecosystem dashboard</span>
            <span class="ed-landing__live-cta-arrow" aria-hidden="true">&rarr;</span>
          </a>

          <template #placeholder>
            <div class="ed-landing__live-grid">
              <div v-for="i in 4" :key="i" class="ed-landing__tpp ed-landing__tpp--skel" />
            </div>
          </template>
        </ClientOnly>
      </div>
    </section>

    <section class="ed-landing__contents">
      <div class="ed-landing__inner">
        <div class="ed-landing__contents-head">
          <div class="ed-landing__contents-eyebrow">
            <span class="ed-landing__eyebrow-dash" />
            Section contents
          </div>
          <h2 class="ed-landing__contents-title">Browse this section</h2>
          <p class="ed-landing__contents-sub">The full set of pages for the Payments (Service Initiation) API.</p>
        </div>

        <div class="ed-cap-grid">
          <component
            :is="card.url ? 'a' : 'div'"
            v-for="card in cards"
            :key="card.title"
            :href="card.url || undefined"
            class="ed-cap-card"
            :class="`ed-cap-card--${card.tone}`"
          >
            <span class="ed-cap-card__top" />
            <div class="ed-cap-card__head">
              <div class="ed-cap-card__meta">
                <span class="ed-cap-card__meta-dot" />
                {{ card.category }}
              </div>
              <h3 class="ed-cap-card__title">{{ card.title }}</h3>
              <p class="ed-cap-card__desc">{{ card.desc }}</p>
            </div>
            <ul v-if="card.subs.length" class="ed-cap-card__subs">
              <li v-for="sub in card.subs" :key="sub.url">
                <a :href="sub.url" class="ed-cap-card__sub">
                  <span class="ed-cap-card__sub-marker" />
                  <span class="ed-cap-card__sub-main">
                    <span class="ed-cap-card__sub-title">{{ sub.title }}</span>
                    <span class="ed-cap-card__sub-hint">{{ sub.hint }}</span>
                  </span>
                  <span class="ed-cap-card__sub-arrow" aria-hidden="true">&rarr;</span>
                </a>
              </li>
            </ul>
          </component>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ed-landing { background: var(--at-bg-cream); color: var(--at-navy-deep); font-family: var(--at-sans); padding-top: 4.25rem; min-height: 100vh; }

.ed-landing__hero { background: var(--at-bg-cream); border-bottom: 1px solid var(--at-grid-line); }
.ed-landing__inner { max-width: var(--at-page-max); margin: 0 auto; padding: 4rem 2rem 3rem; }
.ed-landing__eyebrow { font-family: var(--at-mono); font-size: 0.68rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--at-teal); margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.75rem; }
.ed-landing__eyebrow-dash { width: 24px; height: 1px; background: currentColor; }
.ed-landing__title { font-family: var(--at-serif); font-size: clamp(2.25rem, 5vw, 3.6rem); font-weight: 600; line-height: 1.02; letter-spacing: -0.03em; margin: 0; display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.85rem; }
.ed-landing__read { font-family: var(--at-mono); font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; font-weight: 500; color: var(--at-mute); align-self: center; padding-left: 0.6rem; border-left: 1px solid var(--at-grid-line-2); }
.ed-landing__lede { font-family: var(--at-sans); font-size: 1.1rem; line-height: 1.65; margin: 1.75rem 0 0; max-width: 50rem; color: var(--at-mute-2); }
.ed-landing__lede--tight { margin-top: 0.85rem; }

.ed-landing__role { background: var(--at-surface); border-top: 1px solid var(--at-grid-line); padding: 3rem 0 3.5rem; }
.ed-landing__role .ed-landing__inner { padding-top: 0; padding-bottom: 0; }
.ed-landing__role-card { position: relative; padding: 2.25rem 2.5rem 2rem; background: var(--at-bg-cream); border: 1px solid var(--at-grid-line); }
.ed-landing__role-card::before { content: ""; position: absolute; top: 0; left: 0; bottom: 0; width: 3px; background: #1d4ed8; }
.ed-landing__role-meta { font-family: var(--at-mono); font-size: 0.66rem; letter-spacing: 0.16em; text-transform: uppercase; font-weight: 700; color: #1d4ed8; margin-bottom: 1.1rem; display: flex; align-items: center; gap: 0.6rem; }
.ed-landing__role-tag { display: inline-block; font-size: 0.6rem; letter-spacing: 0.1em; font-weight: 600; color: var(--at-mute); border: 1px solid var(--at-grid-line-2); padding: 0.15rem 0.5rem; background: var(--at-surface); }
.ed-landing__role-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 1rem; margin-bottom: 1rem; }
.ed-landing__role-chip { display: inline-block; font-family: var(--at-mono); font-size: 1rem; letter-spacing: 0.08em; font-weight: 700; color: #1d4ed8; background: rgba(29, 78, 216, 0.1); padding: 0.45rem 0.85rem; align-self: center; }
.ed-landing__role-title { font-family: var(--at-serif); font-size: clamp(1.5rem, 2.6vw, 2rem); font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin: 0; color: var(--at-navy-deep); }
.ed-landing__role-body { font-family: var(--at-sans); font-size: 1rem; line-height: 1.65; color: var(--at-mute-2); margin: 0; max-width: 60rem; }
.ed-landing__role-body strong { color: var(--at-navy-deep); font-weight: 600; }
.ed-landing__role-body :deep(code), .ed-landing__role-body code { font-family: var(--at-mono); font-size: 0.86em; background: color-mix(in srgb, var(--at-grid-line) 55%, var(--at-bg-cream)); border: 1px solid var(--at-grid-line); padding: 0.08em 0.4em; }
.ed-landing__role-body :deep(a), .ed-landing__role-body a { color: var(--at-teal-deep); text-decoration: none; border-bottom: 1px solid currentColor; }
.ed-landing__role-h3 { font-family: var(--at-serif); font-size: 1.15rem; font-weight: 600; letter-spacing: -0.015em; color: var(--at-navy-deep); margin: 1.75rem 0 0.65rem; }

.ed-landing__caps-head { margin: 3rem 0 1.25rem; }
.ed-landing__caps-eyebrow { font-family: var(--at-mono); font-size: 0.68rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--at-teal); display: flex; align-items: center; gap: 0.75rem; }

.ed-landing__live { background: var(--at-bg-cream); border-top: 1px solid var(--at-grid-line); padding: 3.5rem 0 5rem; }
.ed-landing__live .ed-landing__inner { padding-top: 0; padding-bottom: 0; }
.ed-landing__live-head { margin-bottom: 1.85rem; }
.ed-landing__live-eyebrow { font-family: var(--at-mono); font-size: 0.68rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--at-teal); margin-bottom: 1rem; display: flex; align-items: center; gap: 0.75rem; }
.ed-landing__live-title { font-family: var(--at-serif); font-size: clamp(1.5rem, 2.6vw, 2rem); font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin: 0 0 0.6rem; color: var(--at-navy-deep); }
.ed-landing__live-sub { font-family: var(--at-sans); font-size: 0.95rem; line-height: 1.6; color: var(--at-mute-2); margin: 0; }
.ed-landing__live-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: 0.85rem; }
.ed-landing__tpp { display: flex; align-items: center; gap: 0.85rem; padding: 1rem 1.15rem; background: var(--at-surface); border: 1px solid var(--at-grid-line); min-height: 4.5rem; text-decoration: none; color: inherit; transition: border-color 0.15s ease; }
.ed-landing__tpp:hover { border-color: var(--at-teal-deep); }
.ed-landing__tpp--skel { background: color-mix(in srgb, var(--at-grid-line) 30%, var(--at-surface)); }
.ed-landing__tpp--more { flex-direction: column; justify-content: center; gap: 0.2rem; background: color-mix(in srgb, var(--at-teal-deep) 6%, var(--at-surface)); border-style: dashed; text-align: center; }
.ed-landing__tpp-more-dots { font-family: var(--at-serif); font-size: 1.4rem; letter-spacing: 0.08em; font-weight: 600; color: var(--at-teal-deep); line-height: 1; }
.ed-landing__tpp-more-label { font-family: var(--at-mono); font-size: 0.66rem; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 700; color: var(--at-teal-deep); }
.ed-landing__tpp-logo { flex-shrink: 0; width: 2.5rem; height: 2.5rem; display: flex; align-items: center; justify-content: center; background: var(--at-bg-cream); border: 1px solid var(--at-grid-line); overflow: hidden; }
.ed-landing__tpp-logo img { width: 100%; height: 100%; object-fit: contain; }
.ed-landing__tpp-initials { font-family: var(--at-mono); font-size: 0.78rem; font-weight: 700; color: var(--at-teal-deep); letter-spacing: 0.04em; }
.ed-landing__tpp-name { font-family: var(--at-sans); font-size: 0.92rem; font-weight: 600; color: var(--at-navy-deep); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
.ed-landing__live-empty { font-family: var(--at-sans); font-size: 0.95rem; color: var(--at-mute-2); margin: 0; }
.ed-landing__live-cta { display: inline-flex; align-items: center; gap: 0.6rem; margin-top: 1.5rem; font-family: var(--at-mono); font-size: 0.82rem; letter-spacing: 0.1em; text-transform: uppercase; font-weight: 700; color: var(--at-teal-deep); text-decoration: none; border-bottom: 1px solid currentColor; padding-bottom: 0.25rem; }
.ed-landing__live-cta-arrow { transition: transform 0.18s ease; }
.ed-landing__live-cta:hover .ed-landing__live-cta-arrow { transform: translateX(3px); }

.ed-landing__coverage { background: var(--at-bg-cream); border-top: 1px solid var(--at-grid-line); padding: 3.5rem 0 4rem; }
.ed-landing__coverage .ed-landing__inner { padding-top: 0; padding-bottom: 0; }
.ed-cov__h3 { font-family: var(--at-serif); font-size: 1.15rem; font-weight: 600; letter-spacing: -0.015em; color: var(--at-navy-deep); margin: 1.75rem 0 0.85rem; }
.ed-cov__h3:first-of-type { margin-top: 0; }
.ed-cov { display: grid; grid-template-columns: minmax(14rem, 22rem) repeat(3, 1fr); border: 1px solid var(--at-grid-line); background: var(--at-surface); }
.ed-cov--endpoints { grid-template-columns: minmax(14rem, 22rem) repeat(5, 1fr); }
.ed-cov__row { display: contents; }
.ed-cov__cell { padding: 0.75rem 0.95rem; border-bottom: 1px solid var(--at-grid-line); font-family: var(--at-sans); font-size: 0.9rem; text-align: center; color: var(--at-navy-deep); }
.ed-cov__row:last-child .ed-cov__cell { border-bottom: 0; }
.ed-cov__cell--label { text-align: left; border-right: 1px solid var(--at-grid-line); }
.ed-cov__cell--label code { font-family: var(--at-mono); font-size: 0.85em; color: var(--at-navy-deep); background: none; border: 0; padding: 0; }
.ed-cov__row--head .ed-cov__cell { background: var(--at-navy-deep); font-family: var(--at-mono); font-size: 0.66rem; letter-spacing: 0.16em; text-transform: uppercase; font-weight: 700; color: var(--at-bg-cream); border-bottom: 0; padding-top: 0.7rem; padding-bottom: 0.7rem; }
.ed-cov__row--head .ed-cov__cell + .ed-cov__cell { border-left: 1px solid rgba(250, 250, 247, 0.18); }
.ed-cov__mark.is-yes { font-family: var(--at-mono); font-weight: 700; color: var(--at-teal-deep); }
.ed-cov__mark.is-no { font-family: var(--at-mono); color: var(--at-mute); }

.ed-landing__contents { background: var(--at-surface); border-top: 1px solid var(--at-grid-line); padding: 3.5rem 0 4rem; }
.ed-landing__contents .ed-landing__inner { padding-top: 0; padding-bottom: 0; }
.ed-landing__contents-head { margin-bottom: 1.85rem; }
.ed-landing__contents-eyebrow { font-family: var(--at-mono); font-size: 0.68rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--at-teal); margin-bottom: 1rem; display: flex; align-items: center; gap: 0.75rem; }
.ed-landing__contents-title { font-family: var(--at-serif); font-size: clamp(1.5rem, 2.6vw, 2rem); font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin: 0 0 0.6rem; color: var(--at-navy-deep); }
.ed-landing__contents-sub { font-family: var(--at-sans); font-size: 0.95rem; line-height: 1.6; color: var(--at-mute-2); margin: 0; }
.ed-landing__contents-sub :deep(a), .ed-landing__contents-sub a { color: var(--at-teal-deep); text-decoration: none; border-bottom: 1px solid currentColor; }
.ed-landing__contents-sub :deep(code), .ed-landing__contents-sub code { font-family: var(--at-mono); font-size: 0.86em; background: color-mix(in srgb, var(--at-grid-line) 55%, var(--at-bg-cream)); border: 1px solid var(--at-grid-line); padding: 0.08em 0.4em; }
.ed-landing__contents-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(22.5rem, 1fr)); gap: 1.25rem; }

/* ─── Capability cards ──────────────────────────────────────────────────── */
.ed-cap-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr)); gap: 1.25rem; }

.ed-cap-card { position: relative; display: flex; flex-direction: column; background: var(--at-bg-cream); border: 1px solid var(--at-grid-line); transition: border-color 0.2s ease, box-shadow 0.2s ease; }
.ed-cap-card:hover { border-color: var(--cap-color, var(--at-navy)); }
a.ed-cap-card { text-decoration: none; color: inherit; }
a.ed-cap-card:hover .ed-cap-card__title { color: var(--cap-color); }
a.ed-cap-card:focus-visible { outline: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--cap-color) 45%, transparent); }

.ed-cap-card--gold { --cap-color: var(--at-gold); }
.ed-cap-card--teal { --cap-color: var(--at-teal); }
.ed-cap-card--navy { --cap-color: var(--at-navy); }
.ed-cap-card--violet { --cap-color: #5b21b6; }

.ed-cap-card__top { position: absolute; top: 0; left: 0; width: 56px; height: 3px; background: var(--cap-color); z-index: 1; }

.ed-cap-card__head { padding: 1.85rem 1.6rem 1.25rem; flex: 1; }

.ed-cap-card__meta { display: flex; align-items: center; gap: 0.6rem; font-family: var(--at-mono); font-size: 0.62rem; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 700; color: var(--cap-color); margin-bottom: 0.85rem; }
.ed-cap-card__meta-dot { width: 7px; height: 7px; background: var(--cap-color); border-radius: 50%; box-shadow: 0 0 0 3px color-mix(in srgb, var(--cap-color) 18%, transparent); flex-shrink: 0; }

.ed-cap-card__title { font-family: var(--at-serif); font-size: 1.35rem; font-weight: 500; letter-spacing: -0.02em; line-height: 1.15; color: var(--at-navy-deep); margin: 0 0 0.65rem; transition: color 0.15s ease; }
.ed-cap-card__desc { font-family: var(--at-sans); font-size: 0.92rem; line-height: 1.55; color: var(--at-mute-2); margin: 0; }

.ed-cap-card__subs { list-style: none; margin: 0; padding: 0 1.6rem 0.5rem; display: flex; flex-direction: column; }
.ed-cap-card__sub { display: flex; align-items: center; gap: 0.75rem; padding: 0.7rem 0.55rem; margin: 0 -0.55rem; border-top: 1px solid var(--at-grid-line); text-decoration: none; color: inherit; transition: background 0.15s ease; }
.ed-cap-card__sub:hover { background: color-mix(in srgb, var(--cap-color) 7%, transparent); }
.ed-cap-card__sub:focus-visible { outline: none; background: color-mix(in srgb, var(--cap-color) 10%, transparent); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--cap-color) 45%, transparent); }
.ed-cap-card__sub-marker { width: 6px; height: 6px; background: var(--cap-color); border-radius: 50%; flex-shrink: 0; opacity: 0.5; transition: opacity 0.15s ease, transform 0.15s ease; }
.ed-cap-card__sub:hover .ed-cap-card__sub-marker { opacity: 1; transform: scale(1.2); }
.ed-cap-card__sub-main { display: flex; flex-direction: column; gap: 0.15rem; flex: 1; min-width: 0; }
.ed-cap-card__sub-title { font-family: var(--at-sans); font-size: 0.92rem; font-weight: 600; color: var(--at-navy-deep); }
.ed-cap-card__sub-hint { font-family: var(--at-sans); font-size: 0.78rem; color: var(--at-mute); line-height: 1.4; }
.ed-cap-card__sub-arrow { font-family: var(--at-mono); font-size: 0.95rem; color: var(--cap-color); flex-shrink: 0; opacity: 0; transform: translateX(-4px); transition: opacity 0.15s ease, transform 0.15s ease; }
.ed-cap-card__sub:hover .ed-cap-card__sub-arrow { opacity: 1; transform: translateX(0); }

.ed-link-card { position: relative; display: flex; flex-direction: column; background: var(--at-bg-cream); border: 1px solid var(--at-grid-line); padding: 2rem 1.75rem 1.5rem; text-decoration: none; color: inherit; transition: border-color 0.2s ease, transform 0.2s ease; }
.ed-link-card:hover { border-color: var(--card-color, var(--at-navy)); transform: translateY(-2px); }
.ed-link-card__top { position: absolute; top: 0; left: 0; width: 48px; height: 3px; background: var(--card-color, var(--at-navy)); }
.ed-link-card__meta { display: flex; align-items: center; gap: 0.65rem; margin-bottom: 0.85rem; font-family: var(--at-mono); font-size: 0.62rem; letter-spacing: 0.12em; text-transform: uppercase; flex-wrap: wrap; }
.ed-link-card__cat { font-weight: 700; color: var(--card-color, var(--at-navy)); }
.ed-link-card__path { font-family: var(--at-mono); font-size: 0.78rem; font-weight: 500; letter-spacing: -0.005em; text-transform: none; color: var(--at-navy-deep); background: none; padding: 0; }
.ed-link-card__title { font-family: var(--at-serif); font-size: 1.4rem; font-weight: 500; line-height: 1.2; letter-spacing: -0.02em; color: var(--at-navy-deep); margin: 0 0 0.85rem; }
.ed-link-card__desc { font-family: var(--at-sans); font-size: 0.92rem; line-height: 1.6; color: var(--at-mute-2); margin: 0 0 1.1rem; flex: 1; }
.ed-link-card__desc :deep(code) { font-family: var(--at-mono); font-size: 0.82em; background: rgba(0, 39, 127, 0.06); padding: 0.08em 0.35em; color: var(--at-navy-deep); }
.ed-link-card__foot { display: flex; align-items: center; justify-content: space-between; padding-top: 0.85rem; border-top: 1px solid var(--at-grid-line); font-family: var(--at-mono); font-size: 0.66rem; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 700; color: var(--at-mute); }
.ed-link-card__arrow { color: var(--card-color, var(--at-navy)); transition: transform 0.2s ease; }
.ed-link-card:hover .ed-link-card__arrow { transform: translateX(4px); }

@media (max-width: 720px) {
  .ed-landing__inner { padding: 2.75rem 1.25rem 2rem; }
  .ed-landing__role { padding: 2rem 0 2.25rem; }
  .ed-landing__live, .ed-landing__contents, .ed-landing__coverage { padding: 2.5rem 0 3.5rem; }
  .ed-landing__role-card { padding: 1.5rem 1.5rem 1.35rem; }
  .ed-cov, .ed-cov--endpoints { grid-template-columns: 1fr; }
  .ed-cov__cell--label { border-right: 0; }
}
</style>
