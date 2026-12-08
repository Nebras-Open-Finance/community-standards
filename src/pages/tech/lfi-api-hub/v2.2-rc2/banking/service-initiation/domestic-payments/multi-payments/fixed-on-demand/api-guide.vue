<route lang="yaml">
meta:
  title: Fixed On Demand — API Guide
</route>

<script setup lang="ts">
const decryptNode = `import { compactDecrypt, importPKCS8, decodeJwt } from 'jose'

async function decryptAndValidateConsentPII(
  piiJwe: string
): Promise<Record<string, unknown>> {
  // 1. kid → private key
  const [headerB64] = piiJwe.split('.')
  const { kid } = JSON.parse(Buffer.from(headerB64, 'base64url').toString())
  const privateKey = await importPKCS8(
    enc1KeyStore.getPrivateKeyPem(kid),
    'RSA-OAEP-256'
  )

  // 2. JWE → JWS
  const { plaintext } = await compactDecrypt(piiJwe, privateKey)

  // 3. JWS → payload (signature verification is optional)
  const pii = decodeJwt(new TextDecoder().decode(plaintext))

  // 4. Schema validation against AEDomesticPaymentPII
  validateConsentPiiSchema(pii)

  return pii
}
`

const decryptPython = `import json, base64
from jwcrypto import jwe as jwecrypto

def decrypt_and_validate_consent_pii(pii_jwe: str) -> dict:
    # 1. kid → private key
    header = json.loads(base64.urlsafe_b64decode(pii_jwe.split(".")[0] + "=="))
    private_key = enc1_key_store.get_private_key(header["kid"])

    # 2. JWE → JWS
    token = jwecrypto.JWE()
    token.deserialize(pii_jwe, key=private_key)
    jws = token.payload.decode()

    # 3. JWS → payload (signature verification is optional)
    payload_b64 = jws.split(".")[1]
    pii = json.loads(base64.urlsafe_b64decode(payload_b64 + "=="))

    # 4. Schema validation against AEDomesticPaymentPII
    validate_consent_pii_schema(pii)

    return pii
`

const decryptedPiiExample = `{
  "Initiation": {
    "Creditor": [
      {
        "CreditorAccount": {
          "SchemeName": "IBAN",
          "Identification": "AE220331234567890876543",
          "Name": { "en": "Fatima Al Zaabi" }
        },
        "CreditorAgent": {
          "SchemeName": "BICFI",
          "Identification": "BARBAEAAXXX"
        }
      }
    ],
    "DebtorAccount": {
      "SchemeName": "IBAN",
      "Identification": "AE070331234567890123456"
    }
  },
  "Risk": {
    "PaymentContextCode": "EcommerceGoods",
    "MerchantCategoryCode": "4900"
  },
  "iat": 1745020800,
  "exp": 1745021100,
  "iss": "tpp-client-id"
}
`

const validateCreditorNode = `function isValidUaeIban(iban: string): boolean {
  if (!/^AE\\d{21}$/.test(iban)) return false
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  const numeric = rearranged
    .split('')
    .map(c => (/[A-Z]/.test(c) ? (c.charCodeAt(0) - 55).toString() : c))
    .join('')
  let remainder = 0
  for (const digit of numeric) {
    remainder = (remainder * 10 + Number(digit)) % 97
  }
  return remainder === 1
}

function deriveBicFromIban(iban: string): string {
  // UAE IBAN positions 5-7 (0-indexed 4-6) carry the bank code.
  return bicDirectory.lookupByUaeBankCode(iban.slice(4, 7))
}

interface InvalidResponse { status: 'invalid'; code: string; description: string }

async function validateCreditor(
  creditor: Array<{
    CreditorAccount: {
      SchemeName: string
      Identification: string
      Name?: { en?: string; ar?: string }
    }
    CreditorAgent?: { SchemeName: string; Identification: string }
  }>
): Promise<InvalidResponse | null> {
  // 1. Cardinality
  if (!Array.isArray(creditor) || creditor.length !== 1) {
    return invalid('InvalidCreditor',
      'Fixed On Demand requires exactly one creditor entry.')
  }
  const c = creditor[0]

  // 2. Mandatory fields
  if (c.CreditorAccount.SchemeName !== 'IBAN') {
    return invalid('InvalidCreditor',
      'CreditorAccount.SchemeName MUST be "IBAN" for domestic payments.')
  }
  if (!isValidUaeIban(c.CreditorAccount.Identification)) {
    return invalid('InvalidCreditor',
      'CreditorAccount.Identification is not a valid UAE IBAN.')
  }
  if (!c.CreditorAccount.Name?.en && !c.CreditorAccount.Name?.ar) {
    return invalid('InvalidCreditor',
      'CreditorAccount.Name MUST include at least one of \`en\` or \`ar\`.')
  }

  // 3. BIC consistency
  const derivedBic = deriveBicFromIban(c.CreditorAccount.Identification)
  if (c.CreditorAgent?.Identification && c.CreditorAgent.Identification !== derivedBic) {
    return invalid('InvalidCreditor',
      'CreditorAgent.Identification does not match the BIC derived from the IBAN.')
  }

  // 4. Domestic rail reachability + receiving account state
  const r = await lookupRailReachability(derivedBic)
  if (!r.reachableOnAani && !r.reachableOnUaefts) {
    return invalid('UnreachableCreditorAccount',
      'Creditor bank is not reachable on AANI or UAEFTS.')
  }
  if (r.canDetermineAccountState && !r.accountCanReceive) {
    return invalid('UnreachableCreditorAccount',
      'Creditor account cannot currently receive payments.')
  }

  return null
}

const invalid = (code: string, description: string): InvalidResponse =>
  ({ status: 'invalid', code, description })
`

const validateCreditorPython = `import re

def is_valid_uae_iban(iban: str) -> bool:
    if not re.fullmatch(r"AE\\d{21}", iban):
        return False
    rearranged = iban[4:] + iban[:4]
    numeric = "".join(
        str(ord(c) - 55) if c.isalpha() else c for c in rearranged
    )
    return int(numeric) % 97 == 1


def derive_bic_from_iban(iban: str) -> str:
    return bic_directory.lookup_by_uae_bank_code(iban[4:7])


def _invalid(code, description):
    return {"status": "invalid", "code": code, "description": description}


def validate_creditor(creditor):
    # 1. Cardinality
    if not isinstance(creditor, list) or len(creditor) != 1:
        return _invalid("InvalidCreditor",
            "Fixed On Demand requires exactly one creditor entry.")
    c = creditor[0]
    acc = c["CreditorAccount"]

    # 2. Mandatory fields
    if acc["SchemeName"] != "IBAN":
        return _invalid("InvalidCreditor",
            'CreditorAccount.SchemeName MUST be "IBAN" for domestic payments.')
    if not is_valid_uae_iban(acc["Identification"]):
        return _invalid("InvalidCreditor",
            "CreditorAccount.Identification is not a valid UAE IBAN.")
    name = acc.get("Name") or {}
    if not name.get("en") and not name.get("ar"):
        return _invalid("InvalidCreditor",
            "CreditorAccount.Name MUST include at least one of \`en\` or \`ar\`.")

    # 3. BIC consistency
    derived_bic = derive_bic_from_iban(acc["Identification"])
    agent_bic = (c.get("CreditorAgent") or {}).get("Identification")
    if agent_bic and agent_bic != derived_bic:
        return _invalid("InvalidCreditor",
            "CreditorAgent.Identification does not match the BIC derived from the IBAN.")

    # 4. Domestic rail reachability + receiving account state
    r = lookup_rail_reachability(derived_bic)
    if not r.reachable_on_aani and not r.reachable_on_uaefts:
        return _invalid("UnreachableCreditorAccount",
            "Creditor bank is not reachable on AANI or UAEFTS.")
    if r.can_determine_account_state and not r.account_can_receive:
        return _invalid("UnreachableCreditorAccount",
            "Creditor account cannot currently receive payments.")

    return None
`

const validateResponseExample = `{
  "data": {
    "status": "invalid",
    "code": "InvalidCreditor",
    "description": "CreditorAccount.Identification is not a valid UAE IBAN."
  },
  "meta": {}
}
`

const decryptPaymentNode = `async function decryptAndValidatePaymentPII(piiJwe: string) {
  const pii = await decryptPii(piiJwe) // shared decrypt helper
  validatePaymentPiiSchema(pii)         // AEDomesticPaymentPIIProperties
  return pii
}
`

const decryptPaymentPython = `def decrypt_and_validate_payment_pii(pii_jwe: str) -> dict:
    pii = decrypt_pii(pii_jwe)              # shared decrypt helper
    validate_payment_pii_schema(pii)        # AEDomesticPaymentPIIProperties
    return pii
`

const matchPatternANode = `async function matchPaymentCreditorToConsent(
  consentId: string,
  paymentPii: { Initiation: { Creditor: ConsentTimeCreditor } }
): Promise<void> {
  const consentCreditor = await consentStore.getCreditor(consentId)
  if (!consentCreditor) {
    throw httpError(400, 'Consent.Invalid', \`No stored consent for \${consentId}.\`)
  }

  if (!isExactMatch(consentCreditor, paymentPii.Initiation.Creditor)) {
    throw httpError(400, 'Consent.FailsControlParameters',
      'Payment creditor does not match the creditor authorised on the consent.')
  }
}

function isExactMatch(consentCreditor: any, paymentCreditor: any): boolean {
  return (
    consentCreditor.CreditorAccount.SchemeName === paymentCreditor.CreditorAccount.SchemeName &&
    consentCreditor.CreditorAccount.Identification === paymentCreditor.CreditorAccount.Identification &&
    consentCreditor.CreditorAccount.Name?.en === paymentCreditor.CreditorAccount.Name?.en &&
    consentCreditor.CreditorAccount.Name?.ar === paymentCreditor.CreditorAccount.Name?.ar &&
    consentCreditor.CreditorAgent?.SchemeName === paymentCreditor.CreditorAgent?.SchemeName &&
    consentCreditor.CreditorAgent?.Identification === paymentCreditor.CreditorAgent?.Identification
  )
}
`

const matchPatternAPython = `def match_payment_creditor_to_consent(consent_id: str, payment_pii: dict) -> None:
    consent_creditor = consent_store.get_creditor(consent_id)
    if consent_creditor is None:
        raise HttpError(400, "Consent.Invalid",
            f"No stored consent for {consent_id}.")

    if not is_exact_match(consent_creditor, payment_pii["Initiation"]["Creditor"]):
        raise HttpError(400, "Consent.FailsControlParameters",
            "Payment creditor does not match the creditor authorised on the consent.")


def is_exact_match(consent_creditor: dict, payment_creditor: dict) -> bool:
    a, b = consent_creditor, payment_creditor
    return (
        a["CreditorAccount"]["SchemeName"] == b["CreditorAccount"]["SchemeName"]
        and a["CreditorAccount"]["Identification"] == b["CreditorAccount"]["Identification"]
        and (a["CreditorAccount"].get("Name") or {}).get("en") == (b["CreditorAccount"].get("Name") or {}).get("en")
        and (a["CreditorAccount"].get("Name") or {}).get("ar") == (b["CreditorAccount"].get("Name") or {}).get("ar")
        and (a.get("CreditorAgent") or {}).get("SchemeName") == (b.get("CreditorAgent") or {}).get("SchemeName")
        and (a.get("CreditorAgent") or {}).get("Identification") == (b.get("CreditorAgent") or {}).get("Identification")
    )
`

const duplicateInFlightNode = `async function rejectIfDuplicateInFlight(
  consentId: string,
  paymentCreditor: any,
  amount: { Amount: string; Currency: string }
): Promise<void> {
  const inFlight = await paymentStore.findInFlight({
    consentId,
    status: 'Pending',
    creditorIban: paymentCreditor.CreditorAccount.Identification,
    amount: amount.Amount,
    currency: amount.Currency,
  })
  if (inFlight) {
    throw httpError(409, 'Payment.DuplicateInFlight',
      'A payment with the same creditor and amount is already in flight under this consent.')
  }
}
`

const duplicateInFlightPython = `def reject_if_duplicate_in_flight(consent_id: str, payment_creditor: dict, amount: dict) -> None:
    in_flight = payment_store.find_in_flight(
        consent_id=consent_id,
        status="Pending",
        creditor_iban=payment_creditor["CreditorAccount"]["Identification"],
        amount=amount["Amount"],
        currency=amount["Currency"],
    )
    if in_flight:
        raise HttpError(409, "Payment.DuplicateInFlight",
            "A payment with the same creditor and amount is already in flight under this consent.")
`

const postPaymentsRequestExample = `{
  "requestUrl": "https://rs1.[LFICode].apihub.openfinance.ae/open-finance/payment/v2.2/payments",
  "paymentType": "cbuae-payment",
  "request": {
    "Data": {
      "ConsentId": "cac2381a-7111-4c5f-bc2f-4319a93da7c5",
      "Instruction": {
        "Amount": { "Amount": "49.00", "Currency": "AED" }
      },
      "PaymentPurposeCode": "SUBS",
      "PersonalIdentifiableInformation": "eyJhbGciOiJSU0EtT0FFUC0yNTYi...",
      "OpenFinanceBilling": { "Type": "Collection" }
    }
  },
  "requestHeaders": {
    "o3-provider-id": "lfi-123",
    "o3-caller-org-id": "tpp-456",
    "o3-caller-client-id": "client-789",
    "o3-api-uri": "/open-finance/payment/v2.2/payments",
    "o3-api-operation": "POST",
    "o3-ozone-interaction-id": "ozone-xyz",
    "o3-consent-id": "cac2381a-7111-4c5f-bc2f-4319a93da7c5",
    "o3-psu-identifier": "eyJwczoi...",
    "x-fapi-interaction-id": "0f4d3a16-9e27-4f8d-9a5a-3a2f7e9c1b22",
    "x-fapi-auth-date": "Tue, 18 Apr 2026 10:14:22 GMT",
    "x-idempotency-key": "idem-2026-04-18-001"
  },
  "tpp": {
    "clientId": "1675793e-d6e3-4954-96c8-acb9aaa83c53",
    "orgId": "a1b2c3d4-e5f6-7890-abcd-ef0123456789",
    "tppId": "fdd6e0ac-ba7a-4bc4-a986-c45c5daaaf00",
    "tppName": "Example TPP",
    "softwareStatementId": "XvAjPeeYZAdWwrFF..",
    "decodedSsa": {
      "client_id": "1675793e-d6e3-4954-96c8-acb9aaa83c53",
      "client_name": "Example TPP",
      "roles": ["BSIP"]
    }
  },
  "supplementaryInformation": {}
}
`

const postPaymentsResponseExample = `{
  "data": {
    "id": "5ff155ea-853f-480c-ac74-1eaed7c1201f",
    "consentId": "cac2381a-7111-4c5f-bc2f-4319a93da7c5",
    "status": "Pending",
    "statusUpdateDateTime": "2026-04-18T10:14:23Z",
    "creationDateTime": "2026-04-18T10:14:23Z",
    "instruction": {
      "Amount": { "amount": "49.00", "currency": "AED" }
    },
    "paymentPurposeCode": "SUBS",
    "openFinanceBilling": { "Type": "Collection" }
  },
  "meta": {}
}
`

const errorResponseExample = `{
  "errorCode": "Payment.DuplicateInFlight",
  "errorMessage": "A payment with the same creditor and amount is already in flight under this consent."
}
`

const patchSettlementExample = `{
  "paymentResponse.paymentRail": "AANI",
  "paymentResponse.status": "AcceptedSettlementCompleted",
  "paymentResponse.paymentTransactionId": "OFP7d2c1e9a4b6f4c0e8a1b"
}
`

const patchConfirmationExample = `{
  "paymentResponse.paymentRail": "AANI",
  "paymentResponse.status": "AcceptedWithoutPosting",
  "paymentResponse.paymentTransactionId": "OFP7d2c1e9a4b6f4c0e8a1b"
}
`

const patchRailRejectionExample = `{
  "paymentResponse.paymentRail": "AANI",
  "paymentResponse.status": "Rejected",
  "paymentResponse.paymentTransactionId": "OFP7d2c1e9a4b6f4c0e8a1b",
  "paymentResponse.rejectReasonCode": [
    {
      "code": "AANI.AM04",
      "message": "Payment request cannot be executed as insufficient funds at debtor account."
    }
  ]
}
`

const patchScreeningRejectionExample = `{
  "paymentResponse.paymentRail": "AANI",
  "paymentResponse.status": "Rejected",
  "paymentResponse.paymentTransactionId": "OFP7d2c1e9a4b6f4c0e8a1b",
  "paymentResponse.rejectReasonCode": [
    {
      "code": "AANI.ScreeningRejected",
      "message": "Payment rejected by LFI screening controls."
    }
  ]
}
`

const getPaymentResponseExample = `{
  "data": {
    "id": "5ff155ea-853f-480c-ac74-1eaed7c1201f",
    "consentId": "cac2381a-7111-4c5f-bc2f-4319a93da7c5",
    "paymentTransactionId": "OFP7d2c1e9a4b6f4c0e8a1b",
    "status": "AcceptedSettlementCompleted",
    "statusUpdateDateTime": "2026-04-18T10:14:25Z",
    "creationDateTime": "2026-04-18T10:14:23Z",
    "instruction": {
      "Amount": { "amount": "49.00", "currency": "AED" }
    },
    "paymentPurposeCode": "SUBS",
    "openFinanceBilling": { "Type": "Collection" }
  },
  "meta": {}
}
`

const decryptTabs = [
  { label: 'Node.js (jose + ajv)', lang: 'typescript', code: decryptNode },
  { label: 'Python (jwcrypto + jsonschema)', lang: 'python', code: decryptPython },
] as const
const validateCreditorTabs = [
  { label: 'Node.js', lang: 'typescript', code: validateCreditorNode },
  { label: 'Python',  lang: 'python',     code: validateCreditorPython },
] as const
const decryptPaymentTabs = [
  { label: 'Node.js', lang: 'typescript', code: decryptPaymentNode },
  { label: 'Python',  lang: 'python',     code: decryptPaymentPython },
] as const
const matchPatternATabs = [
  { label: 'Node.js', lang: 'typescript', code: matchPatternANode },
  { label: 'Python',  lang: 'python',     code: matchPatternAPython },
] as const
const duplicateInFlightTabs = [
  { label: 'Node.js', lang: 'typescript', code: duplicateInFlightNode },
  { label: 'Python',  lang: 'python',     code: duplicateInFlightPython },
] as const
</script>

<template>
  <div class="ed-doc">
    <section class="ed-doc__hero">
      <div class="ed-doc__inner">
        <div class="ed-doc__eyebrow">
          <span class="ed-doc__eyebrow-dash" />
          LFI · Banking · Service Initiation · Fixed On Demand
        </div>
        <h1 class="ed-doc__title">
          Fixed On Demand &mdash; API Guide
          <span class="ed-doc__read">15 min read</span>
        </h1>
        <p class="ed-doc__lede">
          Fixed On Demand lets a TPP initiate <strong>multiple</strong> domestic payments at a
          <strong>fixed amount</strong> from a customer's account at your LFI via the API Hub. The
          customer authorises the consent once &mdash; approving a specific per-payment amount and
          periodic limits &mdash; and the TPP can then submit individual payments on-demand without
          re-authorisation. Payments run on AANI as the primary rail with UAEFTS as the fallback.
          This guide covers the Ozone Connect endpoints your LFI MUST implement so the Hub can serve
          every payment under the consent from creation through to execution and status retrieval.
        </p>
        <p class="ed-doc__lede">
          The behavioural rules for each endpoint &mdash; validation conditions, error mappings,
          post-execution lifecycle &mdash; are in the
          <a href="./requirements">Fixed On Demand Requirements</a>. This guide covers the request
          and response shape of each endpoint, with code walkthroughs for the parts that need them:
          decrypting the PII, validating the creditor, matching the payment-time PII against the
          consent, and applying the duplicate-in-flight check that is specific to on-demand consent
          types.
        </p>
      </div>
    </section>

    <EdSectionBand
      id="prerequisites"
      num="01"
      color="var(--at-teal)"
      eyebrow="Prerequisites"
      title="What you need before implementing Fixed On Demand"
      tone="cream"
    >
      <EdProse>Before implementing Fixed On Demand, ensure the following are in place:</EdProse>

      <EdBullets>
        <li><strong>API Hub onboarded</strong> &mdash; Your API Hub instance is provisioned and your <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/onboarding/environment-specific/">environment-specific configuration</a> is complete.</li>
        <li><strong>Enc1 key pair generated and registered</strong> &mdash; The TPP encrypts PII to your LFI's <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/onboarding/environment-specific/#enc1-encryption-key">Enc1 public key</a>. Your LFI MUST hold the corresponding private key and be able to look it up by <code>kid</code>.</li>
        <li><strong>Consent Journey implemented</strong> &mdash; The <a href="/tech/lfi-api-hub/v2.2-rc2/consent-journey/api-guide">Consent Journey API Guide</a> MUST be implemented first. A payment cannot be initiated without an authorized consent.</li>
        <li><strong>Ozone Connect connectivity verified</strong> &mdash; Bidirectional mTLS connectivity is confirmed between the API Hub and your Ozone Connect base URL. See <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/connectivity/">Connectivity &amp; Certificates</a>.</li>
        <li><strong>Fixed On Demand advertised</strong> &mdash; <code>ApiMetadata.FixedOnDemand.Supported</code> is set to <code>true</code> on your authorisation server entry in the Trust Framework.</li>
      </EdBullets>
    </EdSectionBand>

    <EdSectionBand
      id="sequence-flow"
      num="02"
      color="var(--at-gold)"
      eyebrow="API Sequence Flow"
      title="End-to-end Fixed On Demand"
      tone="surface"
    >
      <APIFlowViewer title="Fixed On Demand API Flow">
        <APIFlowsOnDemand />
      </APIFlowViewer>
    </EdSectionBand>

    <EdSectionBand
      id="consent-validation"
      num="03"
      color="var(--at-blue-deep, #1d4ed8)"
      eyebrow="Consent Validation"
      title="Validate the consent before it is created"
      tone="cream"
    >
      <EdProse>
        When a TPP creates a payment consent, the API Hub calls your
        <a href="/tech/lfi-api-hub/v2.2-rc2/consent-events/open-api/validate" class="endpoint"><span class="http-method http-method--post">POST</span><code>/consent/action/validate</code></a>
        endpoint <strong>before</strong> the consent is created. Your LFI MUST validate the consent
        and respond with <code>data.status: "valid"</code> or <code>data.status: "invalid"</code>. An
        <code>invalid</code> response prevents the consent being created and the TPP receives an
        error.
      </EdProse>

      <EdProse>
        The full set of validation rules is enumerated in
        <a href="./requirements#consent-validation">Fixed On Demand Requirements &mdash; Consent
        Validation</a>. The two parts that need a code walkthrough are <strong>decrypting the
        PII</strong> and <strong>validating the creditor</strong>; both are covered below.
      </EdProse>

      <h3 class="ed-doc__subhead">Decrypting and validating the PII</h3>
      <EdProse>
        The <code>consent.PersonalIdentifiableInformation</code> field arrives as a JWE compact
        string encrypted by the TPP to your LFI's Enc1 public key. Decryption, schema validation, and
        field-level checks are entirely the LFI's responsibility.
      </EdProse>

      <EdBullets>
        <li>Read the <code>kid</code> from the JWE protected header and look up the matching Enc1 private key.</li>
        <li>Decrypt the JWE &rarr; recover the inner JWS.</li>
        <li>Decode the JWS payload (signature verification is <strong>optional</strong>).</li>
        <li>Validate the decoded payload against the consent-time PII schema &mdash; <code>AEBankServiceInitiationRichAuthorizationRequests.AEDomesticPaymentPII</code>.</li>
      </EdBullets>

      <EdCodeGroup :tabs="decryptTabs" />

      <EdProse>
        For the per-step deep dive see
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/personal-identifiable-information/api-guide/decrypt-pii">How
        to Decrypt PII</a>.
      </EdProse>

      <EdProse>The decrypted consent-time PII for a Fixed On Demand consent looks like:</EdProse>
      <EdCode :code="decryptedPiiExample" lang="json" filename="decrypted PII" />

      <EdProse>
        If decryption fails, schema validation fails, or any required field is missing, respond with
        <code>invalid</code> per
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/personal-identifiable-information/creditor#rejecting-an-invalid-consent">Rejecting
        an invalid consent</a>.
      </EdProse>

      <h3 class="ed-doc__subhead">Validating the Creditor</h3>
      <EdProse>
        For Fixed On Demand, <code>Initiation.Creditor</code> MUST be an array of exactly
        <strong>one</strong> entry &mdash; the single creditor that every payment under this consent
        will pay. The full Creditor rules are in
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/personal-identifiable-information/creditor">Creditor</a>.
      </EdProse>

      <EdBullets>
        <li><strong>Cardinality</strong> &mdash; exactly one entry.</li>
        <li><strong>Mandatory fields</strong> &mdash; <code>CreditorAccount.SchemeName == "IBAN"</code>, valid UAE IBAN, at least one of <code>Name.en</code> or <code>Name.ar</code>.</li>
        <li><strong>BIC consistency</strong> &mdash; derive the BIC from the IBAN; if <code>CreditorAgent.Identification</code> was supplied it MUST match.</li>
        <li><strong>Domestic rail reachability</strong> &mdash; the receiving bank is reachable on AANI or UAEFTS.</li>
      </EdBullets>

      <EdCodeGroup :tabs="validateCreditorTabs" />

      <h3 class="ed-doc__subhead">Validating the DebtorAccount</h3>
      <EdProse>
        If the TPP supplied <code>Initiation.DebtorAccount</code> in the consent PII, your LFI MUST
        also validate it before approving the consent: <code>SchemeName</code> is <code>IBAN</code>,
        the IBAN corresponds to an account held at this LFI, and the account is in a state that
        permits payment initiation. Customer ownership is checked later during the authorisation journey.
      </EdProse>

      <EdProse>
        The full check list and the <code>invalid</code> response shape (with
        <code>code: InvalidDebtorAccount</code>) are in
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/personal-identifiable-information/debtor-account">Debtor
        Account</a>.
      </EdProse>

      <h3 class="ed-doc__subhead">Returning the validate response</h3>
      <EdCode :code="validateResponseExample" lang="json" filename="invalid response" />

      <EdProse>
        See
        <a href="/tech/lfi-api-hub/v2.2-rc2/consent-events/api-guide#validate-post-consent-action-validate">Consent
        Events &amp; Actions &mdash; API Guide</a> for the full validate request and response schema.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="consent-flow"
      num="04"
      color="var(--at-navy)"
      eyebrow="Consent Flow"
      title="Authenticate the customer and pin the debtor account"
      tone="surface"
    >
      <EdProse>
        After consent creation passes validation, the TPP redirects the customer to your LFI's
        <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/onboarding/environment-specific/auth-endpoint">authorization
        endpoint</a> and your LFI runs the standard consent journey. Full details are in the
        <a href="/tech/lfi-api-hub/v2.2-rc2/consent-journey/api-guide">Consent Journey API Guide</a>.
      </EdProse>

      <EdRefTable>
        <table>
          <thead><tr><th>Endpoint</th><th>Direction</th><th>Purpose</th></tr></thead>
          <tbody>
            <tr><td><a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/headless-heimdall/open-api/auth" class="endpoint"><span class="http-method http-method--get">GET</span><code>/auth</code></a></td><td>LFI &rarr; API Hub</td><td>Initiate the authorization interaction</td></tr>
            <tr><td><a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/consent-manager/open-api/consents-consentId" class="endpoint"><span class="http-method http-method--get">GET</span><code>/consents/{consentId}</code></a></td><td>LFI &rarr; API Hub</td><td>Retrieve the full consent details</td></tr>
            <tr><td><a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/consent-manager/open-api/patch-consents-consentId" class="endpoint"><span class="http-method http-method--patch">PATCH</span><code>/consents/{consentId}</code></a></td><td>LFI &rarr; API Hub</td><td>Update consent status, customer identifiers, and the selected debtor account</td></tr>
            <tr><td><a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/headless-heimdall/open-api/auth-interactionId-doConfirm" class="endpoint"><span class="http-method http-method--post">POST</span><code>/auth/{interactionId}/doConfirm</code></a></td><td>LFI &rarr; API Hub</td><td>Complete the interaction successfully</td></tr>
            <tr><td><a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/headless-heimdall/open-api/auth-interactionId-doFail" class="endpoint"><span class="http-method http-method--post">POST</span><code>/auth/{interactionId}/doFail</code></a></td><td>LFI &rarr; API Hub</td><td>Complete the interaction with a failure</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h3 class="ed-doc__subhead">After the consent is authorized</h3>
      <EdProse>
        When the TPP submits a payment instruction to the API Hub's resource server, the API Hub
        validates the access token, checks the consent is <code>Authorised</code>, checks the
        amount/currency match the consent control parameters (for Fixed On Demand this means the
        instructed amount equals <code>PeriodicSchedule.Amount</code> and the per-period count has
        not been exceeded), and validates the request against the OpenAPI schema &mdash; all before
        forwarding to your Ozone Connect
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/open-api/payments" class="endpoint"><span class="http-method http-method--post">POST</span><code>/payments</code></a>
        endpoint covered in the next section.
      </EdProse>

      <EdProse>
        The Hub does <strong>not</strong> decrypt or inspect the PII. Re-validating the PII and
        matching it against the consent at payment time is the LFI's responsibility, covered below.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="post-payments"
      num="05"
      color="var(--at-teal-deep)"
      eyebrow="POST /payments"
      title="Decrypt, validate, persist, return 201"
      tone="cream"
    >
      <p>
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/open-api/payments" class="endpoint"><span class="http-method http-method--post">POST</span><code>/payments</code></a>
        is the central endpoint your LFI implements for payment execution. The API Hub calls it each
        time the TPP submits a payment under an authorized Fixed On Demand consent. Your LFI MUST
        decrypt and validate the PII, match it against the consent, run the synchronous validations
        listed in <a href="./requirements#post-payments-payment-execution">POST <code>/payments</code>
        Requirements</a> &mdash; including the duplicate-in-flight check that is specific to
        on-demand consent types &mdash; create the payment record, and return <code>201</code> with
        the assigned <code>PaymentId</code>.
      </p>

      <EdProse>
        Screening, rail submission, and status propagation happen <strong>after</strong> the
        <code>201</code> response &mdash; see
        <a href="#after-returning-201">After returning 201</a>.
        The payment MUST be submitted to the rail within 3 seconds of returning the
        <code>201</code> &mdash; see <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/domestic-payments/overview/payment-timing">Payment Timing</a>.
      </EdProse>

      <h3 class="ed-doc__subhead">Common request headers</h3>
      <EdRefTable>
        <table>
          <thead><tr><th>Header</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>o3-provider-id</code></td><td>Yes</td><td>Identifier for your LFI registered in the Hub</td></tr>
            <tr><td><code>o3-aspsp-id</code></td><td>Yes <em>(deprecated)</em></td><td>Deprecated alias for <code>o3-provider-id</code></td></tr>
            <tr><td><code>o3-caller-org-id</code></td><td>Yes</td><td>Organisation ID of the TPP making the underlying request</td></tr>
            <tr><td><code>o3-caller-client-id</code></td><td>Yes</td><td>OIDC client ID of the TPP application</td></tr>
            <tr><td><code>o3-caller-software-statement-id</code></td><td>Yes</td><td>Software statement ID of the TPP application</td></tr>
            <tr><td><code>o3-api-uri</code></td><td>Yes</td><td>The parameterised URL of the API being called by the TPP</td></tr>
            <tr><td><code>o3-api-operation</code></td><td>Yes</td><td>The HTTP method (<code>POST</code>)</td></tr>
            <tr><td><code>o3-ozone-interaction-id</code></td><td>Yes</td><td>Hub-generated interaction ID</td></tr>
            <tr><td><code>o3-consent-id</code></td><td>Yes</td><td>The <code>consentId</code> for which this call is being made</td></tr>
            <tr><td><code>o3-psu-identifier</code></td><td>Yes</td><td>Base64-encoded customer identifier JSON object</td></tr>
            <tr><td><code>o3-caller-interaction-id</code></td><td>No</td><td>Interaction ID passed in by the TPP, if present</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <EdNote type="warning" title="Customer-set FAPI headers are inside the body, not the HTTP request">
        <p>
          The headers the TPP set on its original call to the API Hub &mdash; including
          <code>x-fapi-interaction-id</code>, <code>x-fapi-auth-date</code>,
          <code>x-customer-user-agent</code>, and <code>x-idempotency-key</code> &mdash; are
          forwarded to your LFI <strong>inside the request body</strong> as
          <code>requestHeaders</code>, not on the HTTP headers of the API Hub &rarr; LFI call. Unlike
          Single Instant Payment, Fixed On Demand does <strong>not</strong> require
          <code>x-fapi-customer-ip-address</code> &mdash; the customer may not be present at the time the
          TPP submits an on-demand payment.
          Use <code>x-idempotency-key</code> to recognise a TPP retry &mdash; see
          <a href="#repeated-idempotency-key">Repeated idempotency keys</a>.
        </p>
      </EdNote>

      <h3 class="ed-doc__subhead">Request body</h3>
      <EdProse><code>Content-Type: application/json</code></EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Top-level fields</h4>
      <EdRefTable>
        <table>
          <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>requestUrl</code></td><td>string</td><td>No</td><td>The TPP-facing resource URL the TPP called</td></tr>
            <tr><td><code>paymentType</code></td><td>string</td><td>Yes</td><td>MUST be <code>cbuae-payment</code> for domestic Fixed On Demand</td></tr>
            <tr><td><code>request.Data</code></td><td>object</td><td>Yes</td><td>The payment payload</td></tr>
            <tr><td><code>requestHeaders</code></td><td>object</td><td>Yes</td><td>The complete set of HTTP headers the TPP sent to the API Hub</td></tr>
            <tr><td><code>tpp</code></td><td>object</td><td>Yes</td><td>The TPP's directory record. See <a href="/knowledge-base/articles/tpp-context-block">The <code>tpp</code> and <code>decodedSsa</code> Context Blocks</a></td></tr>
            <tr><td><code>supplementaryInformation</code></td><td>object</td><td>No</td><td>Free-form pass-through context</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>request.Data</code></h4>
      <EdRefTable>
        <table>
          <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>ConsentId</code></td><td>string</td><td>Yes</td><td>MUST equal the <code>o3-consent-id</code> header</td></tr>
            <tr><td><code>Instruction.Amount.Amount</code></td><td>string</td><td>Yes</td><td>For Fixed On Demand this MUST equal the consent's <code>PeriodicSchedule.Amount</code> &mdash; the Hub enforces this before forwarding</td></tr>
            <tr><td><code>Instruction.Amount.Currency</code></td><td>string</td><td>Yes</td><td>MUST be <code>AED</code> for domestic payments</td></tr>
            <tr><td><code>PaymentPurposeCode</code></td><td>string</td><td>Yes</td><td>3-letter ISO 20022 purpose code, e.g. <code>SUBS</code></td></tr>
            <tr><td><code>PersonalIdentifiableInformation</code></td><td>string</td><td>No</td><td>Encrypted PII payload as a JWE compact string</td></tr>
            <tr><td><code>DebtorReference</code></td><td>string</td><td>No</td><td>Reference shown on the debtor's statement</td></tr>
            <tr><td><code>CreditorReference</code></td><td>string</td><td>No</td><td>Reference shown on the creditor's statement</td></tr>
            <tr><td><code>OpenFinanceBilling.Type</code></td><td>string</td><td>Yes</td><td>Billing type</td></tr>
            <tr><td><code>OpenFinanceBilling.MerchantId</code></td><td>string</td><td>No</td><td>Optional merchant identifier</td></tr>
            <tr><td><code>UseFTS</code></td><td>boolean</td><td>No</td><td>Passed through from the TPP. When <code>true</code>, the payment MUST be settled over UAEFTS &mdash; see <a href="#routing-with-usefts">Routing with <code>UseFTS</code></a>. Defaults to <code>false</code></td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Request example</h4>
      <EdCode :code="postPaymentsRequestExample" lang="json" filename="POST /payments request body" />

      <h3 id="reading-the-pii-at-payment-time" class="ed-doc__subhead">Reading the PII at payment time</h3>
      <EdProse>The payment-time PII follows a different shape from the consent-time PII:</EdProse>
      <EdBullets>
        <li><strong><code>Initiation.Creditor</code> is a single object</strong>, not an array.</li>
        <li><strong><code>DebtorAccount</code> is absent</strong>.</li>
        <li>The schema is <code>AEBankServiceInitiation.AEDomesticPaymentPIIProperties</code>.</li>
      </EdBullets>

      <EdCodeGroup :tabs="decryptPaymentTabs" />

      <EdProse>
        If decryption fails, reject with <code>400 JWE.DecryptionError</code>. If schema validation
        fails, reject with <code>400 Body.InvalidFormat</code>.
      </EdProse>

      <h3 id="matching-the-pii-against-the-consent" class="ed-doc__subhead">Matching the PII against the consent</h3>
      <EdProse>
        Per <a href="./requirements#post-payments-payment-execution">POST <code>/payments</code>
        Requirements</a> rule 2, the submitted creditor MUST exactly match the single creditor that
        was on the consent at consent time. Mismatch &rarr;
        <code>400 Consent.FailsControlParameters</code>.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Pattern A &mdash; LFI persisted the decrypted creditor at consent time</h4>
      <EdCodeGroup :tabs="matchPatternATabs" />

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Pattern B &mdash; LFI did not persist the consent-time PII</h4>
      <p>
        If your LFI did not persist the decrypted PII at consent time, fetch the consent from the
        API Hub via
        <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/consent-manager/open-api/consents-consentId" class="endpoint"><span class="http-method http-method--get">GET</span><code>/consents/{consentId}</code></a>,
        decrypt the consent's <code>PersonalIdentifiableInformation</code> field, and run the same
        <code>isExactMatch</code> comparison against <code>Initiation.Creditor[0]</code>.
      </p>

      <h3 id="repeated-idempotency-key" class="ed-doc__subhead">Repeated idempotency keys</h3>
      <ApiGuideStepLfiIdempotency :rule="7" duplicate-in-flight />

      <h3 id="duplicate-in-flight" class="ed-doc__subhead">Duplicate-in-flight check</h3>
      <EdProse>
        Per <a href="./requirements#post-payments-payment-execution">POST <code>/payments</code>
        Requirements</a> rule 6, Fixed On Demand payments are subject to a duplicate-in-flight check
        that on-demand consent types carry but one-off and scheduled payments do not. Before the
        payment record is created, your LFI MUST check whether another payment under the same
        consent, with the same creditor and the same instructed amount, is currently in
        <code>Pending</code> status. If so, reject the new request with
        <code>409 Payment.DuplicateInFlight</code>.
      </EdProse>

      <EdProse>
        This check applies only when the <code>x-idempotency-key</code> does not match a payment
        you have already created &mdash; a matching request is a retry, handled by
        <a href="#repeated-idempotency-key">Repeated idempotency keys</a>. It is also separate from the API Hub's own check, which rejects a
        <code>POST /payments</code> that arrives while another request under the same consent is
        still being processed. This rule covers the later period: after your <code>201</code>, while
        the earlier payment is still <code>Pending</code>.
      </EdProse>

      <EdCodeGroup :tabs="duplicateInFlightTabs" />

      <EdProse>
        Once the prior payment has left <code>Pending</code> (reached
        <code>AcceptedSettlementCompleted</code>, <code>AcceptedCreditSettlementCompleted</code>,
        <code>AcceptedWithoutPosting</code>, or <code>Rejected</code>), a subsequent identical
        payment is permitted.
      </EdProse>

      <h3 class="ed-doc__subhead">Response</h3>
      <EdProse><code>Content-Type: application/json</code></EdProse>
      <EdProse>Return <code>201</code> on successful payment record creation.</EdProse>

      <EdRefTable>
        <table>
          <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>data.id</code></td><td>string</td><td>Yes</td><td>The LFI-assigned <code>PaymentId</code></td></tr>
            <tr><td><code>data.consentId</code></td><td>string</td><td>No</td><td>The consent under which the payment was created</td></tr>
            <tr><td><code>data.paymentTransactionId</code></td><td>string</td><td>No</td><td>End-to-end identifier for the payment on its rail</td></tr>
            <tr><td><code>data.status</code></td><td>string</td><td>Yes</td><td>One of <code>Pending</code>, <code>AcceptedSettlementCompleted</code>, <code>AcceptedCreditSettlementCompleted</code>, <code>AcceptedWithoutPosting</code>, <code>Rejected</code>, <code>Received</code></td></tr>
            <tr><td><code>data.statusUpdateDateTime</code></td><td>string</td><td>Yes</td><td>ISO 8601 timestamp</td></tr>
            <tr><td><code>data.creationDateTime</code></td><td>string</td><td>Yes</td><td>ISO 8601 timestamp</td></tr>
            <tr><td><code>data.instruction.Amount</code></td><td>object</td><td>No</td><td>The payment amount and currency</td></tr>
            <tr><td><code>data.paymentPurposeCode</code></td><td>string</td><td>Yes</td><td>The purpose code from the request</td></tr>
            <tr><td><code>data.openFinanceBilling.Type</code></td><td>string</td><td>Yes</td><td>The billing type from the request</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example &mdash; successful initiation</h4>
      <EdCode :code="postPaymentsResponseExample" lang="json" filename="201 Created" />

      <h3 class="ed-doc__subhead">Error responses</h3>
      <EdProse>
        Only return an error when the request is invalid. Do not return an error for a payment you have already submitted for processing
        &mdash; see <a href="#repeated-idempotency-key">Repeated idempotency keys</a>. The <code>errorCode</code> values are
        drawn from the
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/open-api/payments">POST
        <code>/payments</code> OpenAPI schema</a> <code>Error400</code> / <code>Error403</code> /
        <code>Error409</code> enums.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>400</code> &mdash; Bad request</h4>
      <EdRefTable>
        <table>
          <thead><tr><th><code>errorCode</code></th><th>When to use</th></tr></thead>
          <tbody>
            <tr><td><code>Body.InvalidFormat</code></td><td>Body fails schema validation</td></tr>
            <tr><td><code>Resource.InvalidFormat</code></td><td>A field is present but not syntactically valid</td></tr>
            <tr><td><code>Consent.Invalid</code></td><td>The consent referenced is unknown to the LFI or has been revoked</td></tr>
            <tr><td><code>Consent.FailsControlParameters</code></td><td>The payment-time creditor does not match the consent-time creditor</td></tr>
            <tr><td><code>Consent.BusinessRuleViolation</code></td><td>An LFI-side business rule blocks the payment</td></tr>
            <tr><td><code>JWE.DecryptionError</code></td><td>PII JWE cannot be decrypted with any registered Enc1 key</td></tr>
            <tr><td><code>JWE.InvalidHeader</code></td><td>PII JWE header is malformed</td></tr>
            <tr><td><code>JWS.InvalidSignature</code> / <code>JWS.Malformed</code> / <code>JWS.InvalidClaim</code> / <code>JWS.InvalidHeader</code></td><td>PII inner JWS fails verification</td></tr>
            <tr><td><code>GenericRecoverableError</code> / <code>GenericError</code></td><td>Other validation errors</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>403</code> &mdash; Forbidden</h4>
      <EdRefTable>
        <table>
          <thead><tr><th><code>errorCode</code></th><th>When to use</th></tr></thead>
          <tbody>
            <tr><td><code>AccessToken.InvalidScope</code></td><td>The Hub's token does not include the required scope</td></tr>
            <tr><td><code>Consent.AccountTemporarilyBlocked</code></td><td>Debtor account is <code>Inactive</code>, <code>Dormant</code>, or <code>Suspended</code></td></tr>
            <tr><td><code>Consent.PermanentAccountAccessFailure</code></td><td>Debtor account is <code>Closed</code>, <code>Deceased</code>, or <code>Unclaimed</code></td></tr>
            <tr><td><code>Consent.TransientAccountAccessFailure</code></td><td>Debtor account temporarily inaccessible</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>409</code> &mdash; Conflict</h4>
      <EdRefTable>
        <table>
          <thead><tr><th><code>errorCode</code></th><th>When to use</th></tr></thead>
          <tbody>
            <tr><td><code>Payment.DuplicateInFlight</code></td><td>Another payment with the same creditor and amount under the same consent is still <code>Pending</code></td></tr>
            <tr><td><code>GenericRecoverableError</code></td><td>The <code>x-idempotency-key</code> matches a payment you have already created for this TPP and consent, but the payment details differ. Use <code>errorMessage</code>: <code>Idempotency key mismatch: Request parameters differ from original.</code> &mdash; see <a href="#repeated-idempotency-key">Repeated idempotency keys</a></td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>504</code> &mdash; Gateway Timeout</h4>
      <EdProse>
        You MAY return <code>504</code> when you cannot complete processing within your internal time
        limit. The API Hub treats it as a timeout. The body for this status is not standardised and no
        schema is defined for it. A <code>504</code> is a <code>5xx</code> response, so it counts as a
        failed request under the
        <a href="/policy/ozone-connect-availability">Ozone Connect Availability Policy</a>.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example error response</h4>
      <EdCode :code="errorResponseExample" lang="json" filename="error response" />

      <h3 id="after-returning-201" class="ed-doc__subhead">After returning 201</h3>
      <EdProse>
        The <code>201</code> means the payment record exists at your LFI; it does <strong>not</strong>
        mean the payment has settled. The lifecycle from here is asynchronous and is the LFI's
        responsibility:
      </EdProse>

      <EdRefTable>
        <table>
          <thead><tr><th>Stage</th><th>LFI behaviour</th><th>Reference</th></tr></thead>
          <tbody>
            <tr><td>Screening</td><td>Run the LFI's fraud screening, transaction monitoring and AML checks on the payment record. These MUST complete in time for the payment to be submitted to the rail within <strong>3 seconds</strong> of returning the <code>201</code></td><td><a href="./requirements#screening-checks">Screening Checks</a></td></tr>
            <tr><td>Rail submission</td><td>Route as set by <code>UseFTS</code> &mdash; see <a href="#routing-with-usefts">Routing with <code>UseFTS</code></a>. By default, submit to AANI as primary. Fall back to UAEFTS automatically if AANI is unavailable. MUST submit the payment to the rail within <strong>3 seconds</strong> of returning the <code>201</code></td><td><a href="./requirements#rail-submission">Rail Submission</a></td></tr>
            <tr><td>Status propagation</td><td>Call <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/consent-manager/open-api/payment-log-id" class="endpoint"><span class="http-method http-method--patch">PATCH</span><code>/payment-log/{id}</code></a> on the API Hub Consent Manager immediately on each of: <strong>submission</strong> to <code>AANI</code> or <code>FTS</code> &mdash; PATCH <code>AcceptedSettlementCompleted</code>, without waiting for any response from the rail; and the <strong>rail&rsquo;s response</strong> &mdash; PATCH the terminal status. Every PATCH MUST carry <code>paymentResponse.paymentRail</code>, and on <code>AANI</code> and <code>FTS</code> also <code>paymentResponse.paymentTransactionId</code></td><td><a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/domestic-payments/overview/payment-timing">Payment Timing</a>, <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/domestic-payments/overview/payment-status">Payment Status</a></td></tr>
            <tr><td>Rail rejection</td><td>If the rail rejects the payment, PATCH <code>paymentResponse.status: Rejected</code> with <code>rejectReasonCode[].code</code> namespaced to the rail named in <code>paymentResponse.paymentRail</code> (<code>AANI.</code>, <code>FTS.</code> or <code>LFI.</code>)</td><td><a href="./requirements#rail-submission">Rail Submission</a></td></tr>
            <tr><td>Status retrieval</td><td>Continue serving <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/open-api/payments-PaymentId" class="endpoint"><span class="http-method http-method--get">GET</span><code>/payments/{paymentId}</code></a> for at least 1 year</td><td><a href="#behavioural-rules">GET <code>/payments/{paymentId}</code> rules below</a></td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h3 id="routing-with-usefts" class="ed-doc__subhead">Routing with <code>UseFTS</code></h3>
      <EdProse>
        The TPP may set <code>UseFTS</code> on the payment request to require settlement over UAEFTS. The
        API Hub passes the value through as <code>request.Data.UseFTS</code>. Route the payment as
        follows:
      </EdProse>

      <EdRefTable>
        <table>
          <thead><tr><th>Payment</th><th>LFI behaviour</th></tr></thead>
          <tbody>
            <tr><td><code>UseFTS</code> is <code>true</code></td><td>MUST settle the payment over UAEFTS and MUST NOT settle it over AANI. If UAEFTS is not available, MUST reject the payment rather than fall back to AANI: PATCH <code>paymentResponse.status: Rejected</code> with <code>paymentResponse.paymentRail: FTS</code> and an <code>FTS.</code>-namespaced reject reason</td></tr>
            <tr><td><code>UseFTS</code> is <code>false</code> or absent</td><td>Apply the default routing: submit to AANI as primary, and fall back to UAEFTS where your routing rules require it</td></tr>
            <tr><td>Debtor and creditor accounts both held at your LFI</td><td>Ignore <code>UseFTS</code>. Book the payment on your own ledger and report <code>paymentResponse.paymentRail: LFI</code></td></tr>
          </tbody>
        </table>
      </EdRefTable>
    </EdSectionBand>

    <EdSectionBand
      id="patch-payment-log"
      num="06"
      color="var(--at-teal)"
      eyebrow="PATCH /payment-log/:id"
      title="Update payment status on the API Hub"
      tone="surface"
    >
      <p>
        <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/consent-manager/open-api/payment-log-id" class="endpoint"><span class="http-method http-method--patch">PATCH</span><code>/payment-log/:id</code></a>
        updates the payment status on the API Hub. The Hub uses the update to send asynchronous
        notifications to TPPs and to maintain accurate state for billing and limit calculations.
      </p>

      <h3 class="ed-doc__subhead">Request body</h3>
      <EdProse>
        Uses literal flat-key JSON (the dots are part of the key, not nested objects):
      </EdProse>
      <EdProse>
        <strong>From v2.2 the rail selects the contract.</strong>
        <code>paymentResponse.paymentRail</code> is REQUIRED on every PATCH and chooses one of three
        request bodies. The rail determines which statuses the payment may move to, whether
        <code>paymentTransactionId</code> applies, and which reject reason code namespace is accepted.
        <code>Pending</code> is no longer patchable &mdash; a payment is <code>Pending</code> precisely
        because no rail has been selected yet &mdash; and
        <code>paymentResponse.OpenFinanceBilling</code> is no longer patchable through this operation.
        See <a href="/tech/release-notes-and-erratas/changelog/v2.2-rc2/#v2.1-to-v2.2-change-3">changelog &sect;3</a>.
      </EdProse>
      <EdProse>
        On <code>AANI</code> and <code>FTS</code>, the LFI MUST PATCH
        <code>AcceptedSettlementCompleted</code> immediately on submitting the payment to the rail, and
        MUST have submitted it within 3 seconds of returning the <code>201</code> on
        <span class="endpoint"><span class="http-method http-method--post">POST</span><code>/payments</code></span>.
        <code>AcceptedSettlementCompleted</code> is <strong>not terminal</strong>: it records the payment
        having been handed to the rail. The LFI MUST PATCH a second time immediately on receiving the
        rail&rsquo;s response &mdash; to <code>AcceptedWithoutPosting</code> on <code>AANI</code>, to
        <code>AcceptedCreditSettlementCompleted</code> on <code>FTS</code>, or to <code>Rejected</code>
        on either. On <code>LFI</code>, where both accounts are held at this LFI and the payment is
        booked on its own ledger, <code>AcceptedCreditSettlementCompleted</code> and
        <code>Rejected</code> are both terminal and no second PATCH follows. See
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/domestic-payments/overview/payment-timing">Payment Timing</a> for the full sequence.
      </EdProse>
      <EdRefTable>
        <table>
          <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>paymentResponse.paymentRail</code></td><td>string</td><td>Yes</td><td><code>AANI</code>, <code>FTS</code>, or <code>LFI</code> for a payment settled on the LFI&rsquo;s own ledger. REQUIRED on every PATCH from v2.2, and selects the request body: the rail determines the permitted statuses, whether <code>paymentTransactionId</code> applies, and which reject reason code namespace is accepted. Records how the payment was <em>executed</em>, not how it was requested</td></tr>
            <tr><td><code>paymentResponse.status</code></td><td>string</td><td>Yes</td><td>Constrained by the rail. <code>AANI</code>: <code>AcceptedSettlementCompleted</code> (not terminal), <code>AcceptedWithoutPosting</code>, <code>Rejected</code>. <code>FTS</code>: <code>AcceptedSettlementCompleted</code> (not terminal), <code>AcceptedCreditSettlementCompleted</code>, <code>Rejected</code>. <code>LFI</code>: <code>AcceptedCreditSettlementCompleted</code>, <code>Rejected</code>. <code>Pending</code> is NOT patchable from v2.2. See <a href="/tech/lfi-api-hub/v2.2-rc2/api-hub/consent-manager/open-api/payment-log-id">PATCH <code>/payment-log/{id}</code></a></td></tr>
            <tr><td><code>paymentResponse.paymentTransactionId</code></td><td>string</td><td>Conditional</td><td>Required on every PATCH on <code>AANI</code> and <code>FTS</code> &mdash; including <code>AcceptedSettlementCompleted</code> and <code>Rejected</code> &mdash; and not accepted on <code>LFI</code>, where the payment has no such identifier. On <code>AANI</code> it is the pacs.008 <code>TxId</code> your LFI assigned to the payment, which MUST start with <code>OFP</code>; on <code>FTS</code> it is the payment&rsquo;s UAEFTS transaction identifier. Once set, MUST NOT change</td></tr>
            <tr><td><code>paymentResponse.rejectReasonCode[]</code></td><td>array</td><td>Conditional</td><td>Required when status is <code>Rejected</code>, and MUST NOT be sent with any other status</td></tr>
            <tr><td><code>paymentResponse.rejectReasonCode[].code</code></td><td>string</td><td>Yes (in array)</td><td>Namespaced to the rail named on this PATCH, and to that rail only: <code>^AANI\.[A-Za-z0-9]+$</code>, <code>^FTS\.[A-Za-z0-9]+$</code>, or <code>^LFI\.[A-Za-z0-9]+$</code>. A rejection raised at the LFI before submission &mdash; screening, for example &mdash; still carries the namespace of the rail the payment was routed to</td></tr>
            <tr><td><code>paymentResponse.rejectReasonCode[].message</code></td><td>string</td><td>Yes (in array)</td><td>Sanitised, customer-relayable description</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example &mdash; handed to AANI (first PATCH)</h4>
      <EdCode :code="patchSettlementExample" lang="json" filename="handed to AANI" />

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example &mdash; AANI confirmation (second PATCH)</h4>
      <EdCode :code="patchConfirmationExample" lang="json" filename="AANI confirmation" />

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example &mdash; rail rejection</h4>
      <EdCode :code="patchRailRejectionExample" lang="json" filename="rail rejection" />

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example &mdash; LFI screening rejection</h4>
      <EdCode :code="patchScreeningRejectionExample" lang="json" filename="LFI screening rejection" />

      <h3 class="ed-doc__subhead">Response</h3>
      <EdProse>A successful PATCH returns <code>204 No Content</code> with no body.</EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="get-payments-paymentid"
      num="07"
      color="var(--at-gold)"
      eyebrow="GET /payments/:paymentId"
      title="Serve payment status to the TPP"
      tone="cream"
    >
      <p>
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/service-initiation/open-api/payments-PaymentId" class="endpoint"><span class="http-method http-method--get">GET</span><code>/payments/:paymentId</code></a>
        backs the TPP request
        <code>GET https://rs1.LFICODE.apihub.openfinance.ae/open-finance/payment/v2.2/payments/{PaymentId}</code>.
        The TPP polls this to observe screening outcomes, rail settlement, and any subsequent
        rejection.
      </p>

      <h3 class="ed-doc__subhead">Response</h3>
      <EdProse>
        The response shape mirrors the <span class="endpoint"><span class="http-method http-method--post">POST</span><code>/payments</code></span> <code>201</code> response.
      </EdProse>
      <EdCode :code="getPaymentResponseExample" lang="json" filename="GET response" />

      <h3 id="behavioural-rules" class="ed-doc__subhead">Behavioural rules</h3>
      <EdRefTable>
        <table>
          <thead><tr><th>#</th><th>Rule</th></tr></thead>
          <tbody>
            <tr><td>1</td><td><strong>Sustain period</strong> &mdash; Serve <span class="endpoint"><span class="http-method http-method--get">GET</span><code>/payments/{paymentId}</code></span> for at least <strong>1 year from the payment's creation date</strong></td></tr>
            <tr><td>2</td><td><strong>Status consistency with the API Hub</strong> &mdash; The <code>Status</code> returned MUST exactly match the most recent value PATCHed to the API Hub</td></tr>
            <tr><td>3</td><td><strong><code>paymentTransactionId</code> consistency</strong> &mdash; Once set, this endpoint MUST return the same value</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <ApiGuideStepPaymentStatusFromLog version="v2.2-rc2" />

      <h3 class="ed-doc__subhead">Errors</h3>
      <EdRefTable>
        <table>
          <thead><tr><th>Status</th><th><code>errorCode</code></th><th>When to use</th></tr></thead>
          <tbody>
            <tr><td><code>404</code></td><td><code>Resource.NotFound</code></td><td>No payment exists for the supplied <code>paymentId</code></td></tr>
            <tr><td><code>403</code></td><td><code>Consent.AccountTemporarilyBlocked</code> / <code>Consent.PermanentAccountAccessFailure</code></td><td>Debtor account inaccessible</td></tr>
            <tr><td><code>500</code></td><td><code>GenericRecoverableError</code> / <code>GenericError</code></td><td>Transient or unrecoverable server error</td></tr>
            <tr><td><code>504</code></td><td><em>No body defined</em></td><td>You cannot complete processing within your internal time limit. The API Hub treats it as a timeout; the body for this status is not standardised</td></tr>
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
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.85rem;
}
.ed-doc__read {
  font-family: var(--at-mono);
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-weight: 500;
  color: var(--at-mute);
  align-self: center;
  padding-left: 0.6rem;
  border-left: 1px solid var(--at-grid-line-2);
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
.ed-doc__lede :deep(code) {
  font-family: var(--at-mono);
  font-size: 0.86em;
  background: color-mix(in srgb, var(--at-grid-line) 55%, var(--at-bg-cream));
  border: 1px solid var(--at-grid-line);
  padding: 0.08em 0.4em;
}
.ed-doc__lede :deep(a) {
  color: var(--at-navy-deep);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.ed-doc__subhead {
  font-family: var(--at-serif);
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--at-navy-deep);
  margin: 1.75rem 0 0.85rem;
}
.ed-doc__subhead--small { font-size: 1.05rem; margin-top: 1.5rem; }
.ed-doc__subhead :deep(code) {
  font-family: var(--at-mono);
  font-size: 0.8em;
  background: color-mix(in srgb, var(--at-grid-line) 55%, var(--at-bg-cream));
  border: 1px solid var(--at-grid-line);
  padding: 0.08em 0.4em;
}

@media (max-width: 720px) {
  .ed-doc__inner { padding: 2.75rem 1.25rem 2rem; }
}
</style>
