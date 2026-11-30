<route lang="yaml">
meta:
  title: International Payments
  isIndex: true
</route>

<script setup lang="ts">
const SI_BASE = '/tech/tpp-standards/v3.0-draft1/banking/service-initiation'
const IP_BASE = `${SI_BASE}/international-payments`
const PAR_SPEC = '/openapi/v3.0-draft1/standards/uae-authorization-endpoints-openapi.yaml'

// Every payment from a UAE bank account is exactly one of the two. The
// boundary is the Domestic Payment definition: AED *and* an account held in
// the UAE. Failing either condition makes the payment international.
const classification = [
  { currency: 'AED', creditor: 'Held in the UAE', result: 'Domestic Payment', domestic: true },
  { currency: 'Other than AED', creditor: 'Held in the UAE', result: 'International Payment', domestic: false },
  { currency: 'AED', creditor: 'Held outside the UAE', result: 'International Payment', domestic: false },
  { currency: 'Other than AED', creditor: 'Held outside the UAE', result: 'International Payment', domestic: false },
]

interface Comparison { aspect: string; domestic: string; international: string }

// Drawn from the International Payments consent in the v3.0 Authorization
// Endpoints standard (AEBankServiceInitiationInternationalPaymentConsentProperties).
const comparison: Comparison[] = [
  { aspect: 'Currency', domestic: 'AED', international: 'The currency of transfer — any ISO 4217 currency, other than AED where the Creditor Account is held in the UAE' },
  { aspect: 'Creditor Account', domestic: 'Held at a bank in the UAE, identified by IBAN', international: 'Held by a Creditor Agent outside the UAE, or in the UAE in a currency other than AED' },
  { aspect: 'Creditors per consent', domestic: 'A list of one or more', international: 'Exactly one' },
  { aspect: 'Payment types', domestic: 'Single Instant Payment, multi-payment consents, Delegated SCA, Bulk and Batch', international: 'Single Instant Payment only' },
  { aspect: 'Execution', domestic: 'Intra-bank, AANI or UAEFTS', international: 'Swift, or another channel the corridor offers — not settled in real time' },
  { aspect: 'Purpose', domestic: 'PaymentPurposeCode', international: 'Purpose (mandatory), with RegulatoryReporting where an authority requires it' },
  { aspect: 'References', domestic: 'DebtorReference and CreditorReference', international: 'RemittanceInformation' },
  { aspect: 'Charges', domestic: '—', international: 'ChargeBearer, default BorneByDebtor' },
  { aspect: 'Confirmation of Payee', domestic: 'Available', international: 'Not available' },
]

const pages = [
  { title: 'Single Instant Payment', hint: 'Requirements, User Experience and API Guide for an International Payment consent', url: `${IP_BASE}/single-instant-payment/requirements` },
  { title: 'API Reference', hint: 'POST /par with an International Payment consent', url: `${IP_BASE}/open-api/par` },
]
</script>

<template>
  <div class="ed-doc">
    <section class="ed-doc__hero">
      <div class="ed-doc__inner">
        <div class="ed-doc__eyebrow">
          <span class="ed-doc__eyebrow-dash" />
          TPP · Banking · Service Initiation · International Payments
        </div>
        <h1 class="ed-doc__title">International Payments</h1>
        <p class="ed-doc__lede">
          An International Payment is any payment from a User&rsquo;s account at a UAE LFI that is not a
          <RouterLink :to="`${SI_BASE}/domestic-payments/`">Domestic Payment</RouterLink>: a payment in a
          currency other than <strong>UAE Dirham (AED)</strong>, or a payment to an account held
          <strong>outside the UAE</strong>. The LFI executes it over Swift or another channel the corridor
          offers. International Payments are introduced in v3.0.
        </p>
      </div>
    </section>

    <EdSectionBand
      id="definition"
      num="01"
      color="var(--at-teal)"
      eyebrow="Definition"
      title="What is an International Payment"
      tone="cream"
    >
      <div class="ip-definition" role="note" aria-label="Definition of an International Payment">
        <div class="ip-definition__title">Definition</div>
        <p class="ip-definition__body">An <strong>International Payment</strong> is a payment from a UAE bank account that meets <strong>at least one</strong> of the following conditions:</p>
        <ol class="ip-definition__list">
          <li><strong>It is not in UAE Dirham.</strong> The amount of the payment is in a currency other than <code>AED</code>.</li>
          <li><strong>It is to a bank account outside the UAE.</strong> The Creditor Account is held by a Creditor Agent outside the UAE.</li>
        </ol>
      </div>

      <EdProse>
        This is the converse of the Domestic Payment definition, which requires <strong>both</strong> AED
        and an account held in the UAE. Every payment from a UAE bank account is therefore exactly one of
        the two:
      </EdProse>

      <EdRefTable>
        <table>
          <thead>
            <tr><th>Currency</th><th>Creditor Account</th><th>Payment</th></tr>
          </thead>
          <tbody>
            <tr v-for="(c, i) in classification" :key="i">
              <td>{{ c.currency }}</td>
              <td>{{ c.creditor }}</td>
              <td><strong :class="c.domestic ? 'ip-result--domestic' : 'ip-result--international'">{{ c.result }}</strong></td>
            </tr>
          </tbody>
        </table>
      </EdRefTable>

      <h3 class="ip-h3">How the boundary is enforced</h3>
      <EdBullets>
        <li>
          <strong>The consent shape identifies it.</strong> An International Payment consent alone carries
          <code>DestinationCountry</code> and <code>Purpose</code>, both mandatory. Together they identify
          the consent as an International Payment consent rather than a Domestic Payment or Bulk and Batch
          consent.
        </li>
        <li>
          <strong><code>DestinationCountry</code> is the country of the Creditor Agent</strong>, where the
          Creditor Account is held. It is carried outside the encrypted PII so that the API Hub can record
          the corridor of each payment without access to the Creditor&rsquo;s details. Where
          <code>CreditorAgent.BICFI</code> is provided, <code>DestinationCountry</code> SHOULD equal the
          country code of that BIC (its fifth and sixth characters).
        </li>
        <li>
          <strong><code>DestinationCountry</code> is <code>AE</code> only for a non-AED payment to an
          account held in the UAE.</strong> A payment in AED to an account held in the UAE is a Domestic
          Payment, so the API Hub MUST reject at <code>POST /par</code> an International Payment consent
          whose <code>DestinationCountry</code> is <code>AE</code> and whose amount is in <code>AED</code>.
        </li>
      </EdBullets>
    </EdSectionBand>

    <EdSectionBand
      id="differences"
      num="02"
      color="var(--at-gold)"
      eyebrow="Consent"
      title="How an International Payment consent differs"
      tone="surface"
    >
      <EdProse>
        An International Payment consent is a payment to a <strong>single Creditor</strong>, set as a
        Single Instant Payment in <code>ControlParameters.ConsentSchedule.SinglePayment</code>. The LFI
        initiates it immediately after the User authorizes the consent but, unlike a domestic Single
        Instant Payment, it is not settled in real time: the time to credit depends on the corridor, the
        Creditor Agent and any intermediary agents.
      </EdProse>

      <EdRefTable>
        <table>
          <thead>
            <tr><th>Aspect</th><th>Domestic Payment</th><th>International Payment</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in comparison" :key="c.aspect">
              <td><strong>{{ c.aspect }}</strong></td>
              <td>{{ c.domestic }}</td>
              <td>{{ c.international }}</td>
            </tr>
          </tbody>
        </table>
      </EdRefTable>

      <h3 class="ip-h3">Amount and exchange rate</h3>
      <EdBullets>
        <li>
          <strong>The User fixes the amount the Creditor is paid, not the amount debited.</strong>
          <code>SinglePayment.Amount</code> is in the currency of transfer (ISO 20022
          <code>InstructedAmount</code>), with exactly as many decimal places as that currency has in ISO
          4217 &mdash; none for JPY, two for USD and INR, three for KWD, BHD and OMR.
        </li>
        <li>
          <strong>The LFI converts it at its exchange rate</strong>, and MUST present the amount it will
          debit, including any charges the User bears, during authorization.
        </li>
        <li>
          <strong><code>ExchangeRateInformation</code> is optional.</strong> An <code>Agreed</code> rate
          identifies an FX contract the User booked with the LFI, which the LFI MUST execute at. An
          <code>Indicative</code> rate is the estimate the TPP showed the User; it does not bind the LFI.
          Where it is absent, the LFI applies its own rate at execution and MUST present that rate during
          authorization.
        </li>
      </EdBullets>

      <h3 class="ip-h3">Charges, purpose and the parties</h3>
      <EdBullets>
        <li>
          <strong><code>ChargeBearer</code></strong> &mdash; which party bears the charges of the payment
          chain: <code>BorneByDebtor</code> (the default, under which the Creditor is credited the full
          amount), <code>BorneByCreditor</code> or <code>Shared</code>. The LFI MUST present its charges, and
          the effect of <code>ChargeBearer</code> on the amount the Creditor receives, during authorization.
        </li>
        <li>
          <strong><code>Purpose</code></strong> &mdash; the Central Bank of the UAE Purpose of Payment code is
          mandatory; the destination country&rsquo;s purpose code is required only where that country
          requires one. <code>RegulatoryReporting</code> carries any further information an authority of the
          Debtor&rsquo;s or Creditor&rsquo;s country requires.
        </li>
        <li>
          <strong>The Creditor</strong> &mdash; identified as Swift CBPR+ requires: a structured or hybrid
          postal address, and a Creditor Agent identified by BIC or by clearing code.
        </li>
        <li>
          <strong>The Debtor</strong> &mdash; identified by its account alone. The LFI populates the
          Debtor&rsquo;s name, address and identification in the payment message from its own customer
          records.
        </li>
        <li>
          <strong>Not applicable</strong> &mdash; <code>IsDelegatedAuthentication</code>,
          <code>PaymentPurposeCode</code>, <code>DebtorReference</code> and <code>CreditorReference</code> do
          not apply, and Confirmation of Payee is not available for International Payments.
        </li>
      </EdBullets>

      <EdNote type="info" title="Source of truth">
        <p>
          The International Payment consent is defined in the v3.0
          <a :href="PAR_SPEC">Authorization Endpoints</a> standard, as the International Payments shape of
          the Bank Service Initiation consent. See
          <RouterLink :to="`${IP_BASE}/open-api/par`">POST /par</RouterLink> for the full schema.
        </p>
      </EdNote>
    </EdSectionBand>

    <EdSectionBand
      id="in-this-section"
      num="03"
      color="var(--at-blue-deep, #1d4ed8)"
      eyebrow="In this section"
      title="Building International Payments"
      tone="cream"
    >
      <EdRefTable>
        <table>
          <thead>
            <tr><th>Page</th><th>What it covers</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in pages" :key="p.title">
              <td><RouterLink :to="p.url">{{ p.title }}</RouterLink></td>
              <td>{{ p.hint }}</td>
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
.ed-doc__lede :deep(a) { color: var(--at-teal-deep); text-decoration: none; border-bottom: 1px solid currentColor; }

/* ── Definition callout (mirrors .dp-definition on Domestic Payments) ── */
.ip-definition {
  --callout-accent: var(--at-teal-deep);
  margin: 0 0 1.5rem;
  max-width: 50rem;
  padding: 1.1rem 1.25rem 1.15rem;
  border-left: 3px solid var(--callout-accent);
  background: color-mix(in srgb, var(--callout-accent) 7%, var(--at-bg-cream));
}
.ip-definition__title {
  font-family: var(--at-mono);
  font-size: 0.66rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--callout-accent);
  margin-bottom: 0.55rem;
}
.ip-definition__body,
.ip-definition__list {
  font-family: var(--at-sans);
  font-size: 0.98rem;
  line-height: 1.6;
  color: var(--at-navy-deep);
  margin: 0;
}
.ip-definition__list { margin-top: 0.6rem; padding-left: 1.35rem; }
.ip-definition__list li + li { margin-top: 0.4rem; }
.ip-definition strong { font-weight: 600; }
.ip-definition code {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: color-mix(in srgb, var(--at-grid-line) 55%, var(--at-bg-cream));
  border: 1px solid var(--at-grid-line);
  padding: 0.08em 0.4em;
}

.ip-h3 {
  font-family: var(--at-serif);
  font-size: 1.15rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--at-navy-deep);
  margin: 1.75rem 0 0.65rem;
}

.ip-result--domestic { color: var(--at-teal-deep); }
.ip-result--international { color: var(--at-gold); }

@media (max-width: 720px) {
  .ed-doc__inner { padding: 2.75rem 1.25rem 2rem; }
}
</style>
