<route lang="yaml">
meta:
  title: Domestic Payments
  isIndex: true
</route>

<script setup lang="ts">
const SI_BASE = '/tech/tpp-standards/v3.0-draft1/banking/service-initiation'
const DP_BASE = `${SI_BASE}/domestic-payments`

interface PageLink { label: string; url: string }
interface SectionRow { title: string; hint: string; links: PageLink[] }

function typeLinks(slug: string): PageLink[] {
  return [
    { label: 'Requirements', url: `${DP_BASE}/${slug}/requirements` },
    { label: 'User Experience', url: `${DP_BASE}/${slug}/user-journeys` },
    { label: 'API Guide', url: `${DP_BASE}/${slug}/api-guide` },
  ]
}

const multiPaymentTypes = [
  { title: 'Variable On Demand', amount: 'Variable, within limits', timing: 'On demand', creditor: '1–10 defined, or undefined' },
  { title: 'Fixed On Demand', amount: 'Fixed per payment', timing: 'On demand', creditor: '1 defined' },
  { title: 'Variable Periodic Schedule', amount: 'Variable per payment', timing: 'Fixed schedule (1 per period)', creditor: '1 defined' },
  { title: 'Fixed Periodic Schedule', amount: 'Fixed per payment', timing: 'Fixed schedule (1 per period)', creditor: '1 defined' },
  { title: 'Variable Defined Schedule', amount: 'Variable per payment', timing: 'Defined dates', creditor: '1 defined' },
  { title: 'Fixed Defined Schedule', amount: 'Fixed per payment', timing: 'Defined dates', creditor: '1 defined' },
]

const sections: SectionRow[] = [
  { title: 'Single Instant Payment', hint: 'One payment, authorized and submitted in a single flow', links: typeLinks('single-instant-payment') },
  { title: 'Variable On Demand', hint: 'Variable amounts within limits, on demand', links: typeLinks('multi-payments/variable-on-demand') },
  { title: 'Fixed On Demand', hint: 'A fixed amount per payment, on demand', links: typeLinks('multi-payments/fixed-on-demand') },
  { title: 'Variable Periodic Schedule', hint: 'One payment per period, variable amount', links: typeLinks('multi-payments/variable-periodic-schedule') },
  { title: 'Fixed Periodic Schedule', hint: 'One payment per period, fixed amount', links: typeLinks('multi-payments/fixed-periodic-schedule') },
  { title: 'Variable Defined Schedule', hint: 'Payments on dates set at consent time, variable amount', links: typeLinks('multi-payments/variable-defined-schedule') },
  { title: 'Fixed Defined Schedule', hint: 'Payments on dates set at consent time, fixed amount', links: typeLinks('multi-payments/fixed-defined-schedule') },
  { title: 'Delegated SCA', hint: 'Multi-payment consents where the TPP performs Strong Customer Authentication', links: typeLinks('multi-payments/delegated-sca') },
  {
    title: 'Bulk and Batch Payments',
    hint: 'Many payments under one consent and one authorization, for SME and Corporate customers',
    links: [{ label: 'Overview', url: `${DP_BASE}/bulk-batch-payments/` }, ...typeLinks('bulk-batch-payments')],
  },
  { title: 'Payment Rails and Status', hint: 'Execution modes, the Open Finance payment statuses, and how your TPP receives them', links: [{ label: 'Payment Rails and Status', url: `${DP_BASE}/overview/payment-status` }] },
  { title: 'Payment Timing', hint: 'Which status your TPP receives after POST /payments, and when', links: [{ label: 'Payment Timing', url: `${DP_BASE}/overview/payment-timing` }] },
]
</script>

<template>
  <div class="ed-doc">
    <section class="ed-doc__hero">
      <div class="ed-doc__inner">
        <div class="ed-doc__eyebrow">
          <span class="ed-doc__eyebrow-dash" />
          TPP · Banking · Service Initiation · Domestic Payments
        </div>
        <h1 class="ed-doc__title">Domestic Payments</h1>
        <p class="ed-doc__lede">
          A Domestic Payment is a payment in <strong>UAE Dirham (AED)</strong> from a User&rsquo;s account at
          a UAE LFI to an account held at a bank in the UAE. Every payment type in this section &mdash;
          Single Instant Payment, the multi-payment consents, Delegated SCA, and Bulk and Batch Payments
          &mdash; is a Domestic Payment.
        </p>
      </div>
    </section>

    <EdSectionBand
      id="definition"
      num="01"
      color="var(--at-teal)"
      eyebrow="Definition"
      title="What is a Domestic Payment"
      tone="cream"
    >
      <div class="dp-definition" role="note" aria-label="Definition of a Domestic Payment">
        <div class="dp-definition__title">Definition</div>
        <p class="dp-definition__body">A <strong>Domestic Payment</strong> is a payment that meets <strong>both</strong> of the following conditions:</p>
        <ol class="dp-definition__list">
          <li><strong>It is in UAE Dirham.</strong> The amount of the payment is in <code>AED</code>.</li>
          <li><strong>It is from a UAE bank account to a UAE bank account.</strong> The Debtor Account is held at the User&rsquo;s LFI in the UAE, and the Creditor Account is held at a bank in the UAE.</li>
        </ol>
      </div>

      <EdProse>
        A payment that does not meet both conditions &mdash; a payment in any currency other than AED, or
        a payment to an account held outside the UAE &mdash; is an
        <RouterLink :to="`${SI_BASE}/international-payments/`">International Payment</RouterLink>, and
        uses an International Payment consent. None of the payment types in this section apply to it.
      </EdProse>
      <EdProse>
        The API Hub enforces the boundary at <code>POST /par</code>: a payment in AED to an account held in
        the UAE is always a Domestic Payment, so the API Hub MUST reject an International Payment consent
        whose <code>DestinationCountry</code> is <code>AE</code> and whose amount is in <code>AED</code>.
      </EdProse>

      <h3 class="dp-h3">How the conditions appear in a consent</h3>
      <EdBullets>
        <li>
          <strong>Currency</strong> &mdash; every amount in the consent&rsquo;s
          <code>ControlParameters</code>, and the amount of each payment submitted to
          <code>POST /payments</code>, carries a <code>Currency</code> of <code>AED</code>. <code>CurrencyRequest</code> does not
          apply to a Domestic Payment consent.
        </li>
        <li>
          <strong>Creditor Account</strong> &mdash; each <code>CreditorAccount</code> in the consent&rsquo;s
          <RouterLink :to="`${SI_BASE}/personal-identifiable-information/`">Personal Identifiable Information</RouterLink>
          is identified by IBAN: <code>SchemeName</code> is restricted to <code>IBAN</code> for a Domestic
          Payment, and the IBAN of an account held in the UAE begins <code>AE</code>.
        </li>
        <li>
          <strong>Debtor Account</strong> &mdash; the account is held at the LFI the consent is created
          for. The TPP MAY specify it in <code>Initiation.DebtorAccount</code>; where it is omitted, the
          User selects the account at the LFI during authorization.
        </li>
      </EdBullets>
    </EdSectionBand>

    <EdSectionBand
      id="payment-types"
      num="02"
      color="var(--at-gold)"
      eyebrow="Payment types"
      title="Domestic payment types"
      tone="surface"
    >
      <h3 class="dp-h3 dp-h3--first">Single Instant Payment</h3>
      <EdProse>
        A one-time payment initiated immediately once the consent is authorized. The TPP specifies a fixed
        creditor account and amount at consent time; the User authorizes and the payment is submitted in a
        single flow. Suitable for checkout payments, bill settlement, and any scenario where a single, known
        amount is paid to a known recipient.
      </EdProse>

      <h3 class="dp-h3">Multi-Payment Consents</h3>
      <EdProse>
        Multi-payment consents allow a TPP to initiate a series of payments over time under a single User
        authorization. The User authorizes the consent once; the TPP can then submit payments as needed
        within the rules defined at consent time. There are several variants, each suited to different use
        cases:
      </EdProse>
      <EdRefTable>
        <table>
          <thead>
            <tr><th>Consent type</th><th>Amount</th><th>Timing</th><th>Creditor</th></tr>
          </thead>
          <tbody>
            <tr v-for="t in multiPaymentTypes" :key="t.title">
              <td><strong>{{ t.title }}</strong></td>
              <td>{{ t.amount }}</td>
              <td>{{ t.timing }}</td>
              <td>{{ t.creditor }}</td>
            </tr>
          </tbody>
        </table>
      </EdRefTable>
      <EdBullets>
        <li>
          <strong>On Demand</strong> types let the TPP trigger payments at any time within the consent&rsquo;s
          period and limits &mdash; suited to subscription billing, wallet top-ups, and discretionary
          recurring charges.
        </li>
        <li>
          <strong>Periodic Schedule</strong> types enforce exactly one payment per calendar period (for
          example weekly or monthly) &mdash; suited to regular bills and standing payment arrangements.
        </li>
        <li>
          <strong>Defined Schedule</strong> types lock payments to specific future dates set at consent
          time &mdash; suited to instalment plans and known future obligations.
        </li>
      </EdBullets>

      <h3 class="dp-h3">Delegated SCA</h3>
      <EdProse>
        Delegated SCA is a variant of multi-payment consent where Strong Customer Authentication is
        performed by the TPP rather than the LFI. This enables a frictionless in-app payment experience
        &mdash; the User authenticates once within the TPP&rsquo;s interface, and the LFI accepts that
        authentication for subsequent payments. Delegated SCA requires the TPP to hold an explicit
        delegation from the LFI and is subject to additional requirements. See
        <RouterLink :to="`${DP_BASE}/multi-payments/delegated-sca/requirements`">Delegated SCA</RouterLink>
        for details.
      </EdProse>

      <h3 class="dp-h3">Bulk and Batch Payments</h3>
      <EdProse>
        Many Domestic Payments under a single consent and a single authorization, sent as one JSON array
        to <code>POST /bulk-payments</code> and tracked payment by payment. Bulk and Batch Payments are for
        SME and Corporate customers. See
        <RouterLink :to="`${DP_BASE}/bulk-batch-payments/`">Bulk and Batch Payments</RouterLink>.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="rails-status-timing"
      num="03"
      color="var(--at-navy)"
      eyebrow="Execution"
      title="Payment rails, status and timing"
      tone="cream"
    >
      <EdProse>
        The LFI executes every Domestic Payment in one of three modes: <strong>intra-bank</strong> (both
        accounts are held at the same LFI, so no rail is used), <strong>AANI</strong> (the UAE&rsquo;s
        instant payment rail), or <strong>UAEFTS</strong> (the UAE Funds Transfer System). Your TPP does
        not select the execution mode &mdash; the LFI owns that decision.
      </EdProse>
      <EdBullets>
        <li>
          <RouterLink :to="`${DP_BASE}/overview/payment-status`">Payment Rails and Status</RouterLink>
          &mdash; the Open Finance payment statuses, the statuses each execution mode produces, rejection
          reason codes, and how your TPP receives status through event notifications and polling.
        </li>
        <li>
          <RouterLink :to="`${DP_BASE}/overview/payment-timing`">Payment Timing</RouterLink>
          &mdash; which status your TPP receives after it calls <code>POST /payments</code>, and when.
        </li>
      </EdBullets>
    </EdSectionBand>

    <EdSectionBand
      id="in-this-section"
      num="04"
      color="var(--at-blue-deep, #1d4ed8)"
      eyebrow="In this section"
      title="Building Domestic Payments"
      tone="surface"
    >
      <EdRefTable>
        <table>
          <thead>
            <tr><th>Topic</th><th>What it covers</th><th>Pages</th></tr>
          </thead>
          <tbody>
            <tr v-for="s in sections" :key="s.title">
              <td><strong>{{ s.title }}</strong></td>
              <td>{{ s.hint }}</td>
              <td class="dp-links">
                <template v-for="(l, i) in s.links" :key="l.url">
                  <span v-if="i > 0" class="dp-links__sep" aria-hidden="true">·</span>
                  <RouterLink :to="l.url">{{ l.label }}</RouterLink>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </EdRefTable>
    </EdSectionBand>
  </div>
</template>

<style scoped>
.ed-doc {
  background: var(--at-bg-cream);
  color: var(--at-navy-deep);
  font-family: var(--at-sans);
  padding-top: 4.25rem;
  min-height: 100vh;
}

.ed-doc__hero { background: var(--at-bg-cream); border-bottom: 1px solid var(--at-grid-line); }
.ed-doc__inner { max-width: var(--at-page-max); margin: 0 auto; padding: 4rem 2rem 3rem; }

.ed-doc__eyebrow {
  font-family: var(--at-mono);
  font-size: 0.68rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--at-teal);
  margin-bottom: 1.25rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.ed-doc__eyebrow-dash { width: 24px; height: 1px; background: currentColor; }

.ed-doc__title {
  font-family: var(--at-serif);
  font-size: clamp(2.25rem, 5vw, 3.6rem);
  font-weight: 600;
  line-height: 1.02;
  letter-spacing: -0.03em;
  margin: 0;
}

.ed-doc__lede {
  font-family: var(--at-sans);
  font-size: 1.1rem;
  line-height: 1.65;
  margin: 1.75rem 0 0;
  max-width: 50rem;
  color: var(--at-mute-2);
}
.ed-doc__lede :deep(strong) { color: var(--at-navy-deep); font-weight: 600; }

/* ── Definition callout ─────────────────────────────────────────────── */
.dp-definition {
  --callout-accent: var(--at-teal-deep);
  margin: 0 0 1.5rem;
  max-width: 50rem;
  padding: 1.1rem 1.25rem 1.15rem;
  border-left: 3px solid var(--callout-accent);
  background: color-mix(in srgb, var(--callout-accent) 7%, var(--at-bg-cream));
}
.dp-definition__title {
  font-family: var(--at-mono);
  font-size: 0.66rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--callout-accent);
  margin-bottom: 0.55rem;
}
.dp-definition__body,
.dp-definition__list {
  font-family: var(--at-sans);
  font-size: 0.98rem;
  line-height: 1.6;
  color: var(--at-navy-deep);
  margin: 0;
}
.dp-definition__list { margin-top: 0.6rem; padding-left: 1.35rem; }
.dp-definition__list li + li { margin-top: 0.4rem; }
.dp-definition strong { font-weight: 600; }
.dp-definition code {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: color-mix(in srgb, var(--at-grid-line) 55%, var(--at-bg-cream));
  border: 1px solid var(--at-grid-line);
  padding: 0.08em 0.4em;
}

.dp-h3 {
  font-family: var(--at-serif);
  font-size: 1.15rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--at-navy-deep);
  margin: 1.75rem 0 0.65rem;
}
.dp-h3--first { margin-top: 0; }

.dp-links { white-space: nowrap; }
.dp-links__sep { margin: 0 0.4rem; color: var(--at-mute); }

@media (max-width: 720px) {
  .ed-doc__inner { padding: 2.75rem 1.25rem 2rem; }
  .dp-links { white-space: normal; }
}
</style>
