import { computed, type ComputedRef } from 'vue'
import { apiRef, type SidebarItem } from './shared'
import { useSelectedVersion } from '../../composables/useSelectedVersion'
import type { Version } from '../versions'

const BASE = '/tech/tpp-standards'

// Capabilities that do not exist in every version. Keep this list in step with
// the ONLY_IN allowlist in supporting/tests/version-dropdown-coverage.test.mjs
// — a page listed there must also be gated here, or the sidebar offers a link
// that only resolves on some versions.
const DATA_DELETION_CONFIRMATION_VERSIONS: readonly string[] = ['v2.2-rc2']

function hasDataDeletionConfirmation(version: Version): boolean {
  return DATA_DELETION_CONFIRMATION_VERSIONS.includes(version)
}

const PAYMENT_TIMING_VERSIONS: readonly string[] = ['v2.2-rc2', 'v3.0-draft1']

function hasPaymentTiming(version: Version): boolean {
  return PAYMENT_TIMING_VERSIONS.includes(version)
}

// Bulk/Batch Payments as a JSON Instructions array (OFP-001). v2.1 still
// defines the unbuilt file-upload model, which these pages do not document.
const BULK_BATCH_VERSIONS: readonly string[] = ['v2.2-rc2', 'v3.0-draft1']

function hasBulkBatchPayments(version: Version): boolean {
  return BULK_BATCH_VERSIONS.includes(version)
}

// International Payments — scoped for v3.0. Only the API Reference pages exist
// so far; the rest of the section is structure for pages still to come.
const INTERNATIONAL_PAYMENTS_VERSIONS: readonly string[] = ['v3.0-draft1']

function hasInternationalPayments(version: Version): boolean {
  return INTERNATIONAL_PAYMENTS_VERSIONS.includes(version)
}

function internationalPaymentsItems(base: string): SidebarItem[] {
  return [
    { text: 'Overview', link: `${base}/` },
    {
      text: 'Single Instant Payment',
      collapsed: true,
      items: multiPaymentItems(`${base}/single-instant-payment`),
    },
    {
      text: 'Multi Payments',
      collapsed: true,
      items: [
        { text: 'Fixed Periodic Schedule', collapsed: true, items: multiPaymentItems(`${base}/multi-payments/fixed-periodic-schedule`) },
      ],
    },
    {
      text: 'API Reference',
      collapsed: true,
      items: [
        apiRef('GET', '/international-payments-discovery', `${base}/open-api/international-payments-discovery`),
        apiRef('POST', '/par', `${base}/open-api/par`),
      ],
    },
  ]
}

const ATTESTATION_CONSENTS = [
  ['/account-access-consents', 'account-access-consents'],
  ['/payment-consents', 'payment-consents'],
  ['/insurance-consents', 'insurance-consents'],
] as const

function dataDeletionApiRefs(base: string): SidebarItem[] {
  return ATTESTATION_CONSENTS.flatMap(([path, slug]) => [
    apiRef('POST', `${path}/{ConsentId}/attestations`, `${base}/post-${slug}-ConsentId-attestations`),
    apiRef('GET', `${path}/{ConsentId}/attestations`, `${base}/get-${slug}-ConsentId-attestations`),
  ])
}

function multiPaymentItems(base: string): SidebarItem[] {
  return [
    { text: 'Requirements', link: `${base}/requirements` },
    { text: 'User Experience', link: `${base}/user-journeys` },
    { text: 'API Guide', link: `${base}/api-guide` },
  ]
}

// The /bulk-payments operations serve only Bulk/Batch Payments, so their API
// Reference sits inside the section rather than under Service Initiation.
function bulkBatchItems(base: string): SidebarItem[] {
  return [
    { text: 'Overview', link: `${base}/` },
    ...multiPaymentItems(base),
    {
      text: 'API Reference',
      collapsed: true,
      items: [
        apiRef('POST', '/bulk-payments', `${base}/open-api/bulk-payments`),
        apiRef('GET', '/bulk-payments/{BulkPaymentId}', `${base}/open-api/bulk-payments-BulkPaymentId`),
        apiRef('GET', '/bulk-payments/{BulkPaymentId}/payments/{PaymentId}', `${base}/open-api/bulk-payments-BulkPaymentId-payments-PaymentId`),
        apiRef('GET', '/bulk-payments', `${base}/open-api/bulk-payments-idempotency`),
      ],
    },
  ]
}

const INSURANCE_TYPES = [
  ['Employment', 'employment'],
  ['Health',     'health'],
  ['Home',       'home'],
  ['Life',       'life'],
  ['Motor',      'motor'],
  ['Renters',    'renters'],
  ['Travel',     'travel'],
] as const

function insuranceApiRef(base: string): SidebarItem[] {
  return INSURANCE_TYPES.map(([label, slug]) => ({
    text: `${label} Insurance`,
    collapsed: true,
    items: [
      apiRef('GET', `/${slug}-insurance-policies`, `${base}/${slug}-insurance-policies`),
      apiRef('GET', `/${slug}-insurance-policies/{InsurancePolicyId}`, `${base}/${slug}-insurance-policies-InsurancePolicyId`),
    ],
  }))
}

function insuranceQuotationApiRef(base: string): SidebarItem[] {
  return INSURANCE_TYPES.map(([label, slug]) => ({
    text: `${label} Insurance`,
    collapsed: true,
    items: [
      apiRef('POST', `/${slug}-insurance-quotes`, `${base}/${slug}-insurance-quotes`),
      apiRef('GET', `/${slug}-insurance-quotes/{QuoteId}`, `${base}/get-${slug}-insurance-quotes-QuoteId`),
      apiRef('PATCH', `/${slug}-insurance-quotes/{QuoteId}`, `${base}/patch-${slug}-insurance-quotes-QuoteId`),
      apiRef('POST', `/${slug}-insurance-policies`, `${base}/post-${slug}-insurance-policies`),
    ],
  }))
}

export const buildTppSidebar = (version: Version): SidebarItem[] => [
  {
    text: 'Getting Started',
    collapsed: true,
    items: [
      { text: 'Sandbox Quickstart', link: `${BASE}/${version}/getting-started/` },
      { text: 'Postman Guide', link: `${BASE}/${version}/getting-started/postman` },
      { text: 'Sandbox Model Bank', link: `${BASE}/sandbox/model-bank` },
      {
        text: 'Sandbox Model Insurer',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/sandbox/model-insurer/` },
          { text: 'Quotation', link: `${BASE}/sandbox/model-insurer/quotation` },
        ],
      },
    ],
  },
  {
    text: 'Trust Framework (Directory)',
    collapsed: true,
    items: [
      { text: 'Overview & Organisations', link: `${BASE}/trust-framework/` },
      {
        text: 'Onboarding',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/trust-framework/onboarding/` },
          { text: 'Organisation Admins', link: `${BASE}/trust-framework/organisation-admins` },
          { text: 'Adding Users', link: `${BASE}/trust-framework/adding-users` },
          { text: 'User/Admin Sign Up', link: `${BASE}/trust-framework/user-sign-up` },
        ],
      },
      { text: 'Roles', link: `${BASE}/trust-framework/roles/` },
      {
        text: 'Applications',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/trust-framework/application` },
          { text: 'Creating An Application', link: `${BASE}/trust-framework/creating-an-application` },
          { text: 'Redirect URIs', link: `${BASE}/trust-framework/redirect-uri/` },
          {
            text: 'Keys & Certificates',
            collapsed: true,
            items: [
              { text: 'Overview',   link: `${BASE}/trust-framework/certificates/`},
              { text: 'Client Transport', link: `${BASE}/trust-framework/certificates/client-transport` },
              { text: 'Client Signing', link: `${BASE}/trust-framework/certificates/client-signing` },
              { text: 'Client Encryption', link: `${BASE}/trust-framework/certificates/client-encryption` },
              { text: 'Certificates with a SAN', link: `${BASE}/trust-framework/certificates-san/` },
            ],
          },
        ],
      },
      { text: 'Contacts', link: `${BASE}/trust-framework/contacts` },
      {
        text: 'LFI Discovery',
        collapsed: true,
        items: [
          { text: 'Overview & /participants', link: `${BASE}/trust-framework/api-discovery/` },
          {
            text: 'Authorisation Servers',
            collapsed: true,
            items: [
              { text: 'Overview', link: `${BASE}/trust-framework/authorisation-servers`},
              { text: 'Discovery', link: `${BASE}/trust-framework/well-known/` },
            ],
          },
          { text: 'API Resources', link: `${BASE}/trust-framework/api-resources` },
          { text: 'Flags & Meta Data', link: `${BASE}/trust-framework/flags-metadata` },
          {
            text: 'API Reference',
            collapsed: true,
            items: [
              apiRef('GET', '/participants', `${BASE}/trust-framework/open-api/participants`),
            ],
          },
        ],
      },
    ],
  },

  {
    text: 'Registration',
    collapsed: true,
    items: [
      { text: 'Overview & API Guide', link: `${BASE}/registration/api-guide` },
      {
        text: 'API Reference',
        collapsed: true,
        items: [
          apiRef('POST', '/tpp-registration', `${BASE}/registration/open-api/tpp-registration`),
        ],
      },
    ],
  },

  {
    text: 'Security, Auth & Headers',
    collapsed: true,
    items: [
      {
        text: 'FAPI Security Profile',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/security/fapi` },
          { text: 'Preparing /par request JWT', link: `${BASE}/security/fapi/request-jwt` },
          { text: 'Message Signing', link: `${BASE}/security/fapi/message-signing` },
          { text: 'Message Encryption', link: `${BASE}/security/fapi/message-encryption` },
          { text: 'Receiving Event Notifications', link: `${BASE}/security/fapi/receiving-events` },
          { text: 'Opening the Authorization Redirect', link: `${BASE}/security/fapi/opening-the-redirect` },
          { text: 'Handling Authorization Callbacks', link: `${BASE}/security/fapi/handling-callback` },
        ],
      },
      {
        text: 'Tokens & Assertions',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/security/tokens` },
          { text: 'Preparing Client Assertion', link: `${BASE}/security/tokens/client-assertion` },
          {
            text: 'API Reference',
            collapsed: true,
            items: [
              apiRef('POST', '/token', `${BASE}/security/tokens/open-api/token`),
            ],
          },
        ],
      },
      { text: 'Request Headers', link: `${BASE}/security/request-headers` },
    ],
  },

  {
    text: 'Consent',
    collapsed: true,
    items: [
      { text: 'Overview', link: `${BASE}/${version}/consent/` },
      { text: 'Requirements', link: `${BASE}/${version}/consent/requirements` },
      { text: 'API Guide', link: `${BASE}/${version}/consent/api-guide` },
      {
        text: 'Consent Management Interface',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/${version}/consent/consent-management-interface` },
          {
            text: 'Bank Data Sharing',
            collapsed: true,
            items: [
              { text: 'Requirements', link: `${BASE}/${version}/consent/consent-management-interface/bank-data-sharing/requirements` },
              { text: 'User Experience', link: `${BASE}/${version}/consent/consent-management-interface/bank-data-sharing/user-experience` },
            ],
          },
          {
            text: 'Bank Service Initiation',
            collapsed: true,
            items: [
              { text: 'Requirements', link: `${BASE}/${version}/consent/consent-management-interface/bank-service-initiation/requirements` },
              { text: 'User Experience', link: `${BASE}/${version}/consent/consent-management-interface/bank-service-initiation/user-experience` },
            ],
          },
          {
            text: 'Insurance Data Sharing',
            collapsed: true,
            items: [
              { text: 'Requirements', link: `${BASE}/${version}/consent/consent-management-interface/insurance-data-sharing/requirements` },
              { text: 'User Experience', link: `${BASE}/${version}/consent/consent-management-interface/insurance-data-sharing/user-experience` },
            ],
          },
        ],
      },
      // Introduced in v2.2 — omitted from versions that predate it.
      ...(hasDataDeletionConfirmation(version)
        ? [{
          text: 'Data Deletion Confirmation',
          collapsed: true,
          items: [
            { text: 'Overview', link: `${BASE}/${version}/consent/data-deletion-confirmation/` },
            {
              text: 'API Reference',
              collapsed: true,
              items: dataDeletionApiRefs(`${BASE}/${version}/consent/data-deletion-confirmation/open-api`),
            },
          ],
        }]
        : []),
      {
        text: 'API Reference',
        collapsed: true,
        items: [
          {
            text: 'Create Consent',
            items: [
              apiRef('POST', '/par', `${BASE}/${version}/consent/open-api/par`),
            ],
          },
          {
            text: 'Bank Data Sharing',
            items: [
              apiRef('GET', '/account-access-consents', `${BASE}/${version}/consent/open-api/account-access-consents`),
              apiRef('GET', '/account-access-consents/{ConsentId}', `${BASE}/${version}/consent/open-api/account-access-consents-ConsentId`),
              apiRef('PATCH', '/account-access-consents/{ConsentId}', `${BASE}/${version}/consent/open-api/patch-account-access-consents-ConsentId`),
            ],
          },
          {
            text: 'Bank Service Initiation',
            items: [
              apiRef('GET', '/payment-consents', `${BASE}/${version}/consent/open-api/payment-consents`),
              apiRef('GET', '/payment-consents/{ConsentId}', `${BASE}/${version}/consent/open-api/payment-consents-ConsentId`),
              apiRef('PATCH', '/payment-consents/{ConsentId}', `${BASE}/${version}/consent/open-api/patch-payment-consents-ConsentId`),
            ],
          },
          {
            text: 'Insurance Data Sharing',
            items: [
              apiRef('GET', '/insurance-consents', `${BASE}/${version}/consent/open-api/insurance-consents`),
              apiRef('GET', '/insurance-consents/{ConsentId}', `${BASE}/${version}/consent/open-api/insurance-consents-ConsentId`),
              apiRef('PATCH', '/insurance-consents/{ConsentId}', `${BASE}/${version}/consent/open-api/patch-insurance-consents-ConsentId`),
            ],
          },
        ],
      },
    ],
  },

  {
    text: 'Banking',
    collapsed: true,
    items: [
      { text: 'Overview', link: `${BASE}/${version}/banking` },
      {
        text: 'Data Sharing',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/${version}/banking/data-sharing` },
          { text: 'Requirements', link: `${BASE}/${version}/banking/data-sharing/requirements` },
          { text: 'User Experience', link: `${BASE}/${version}/banking/data-sharing/user-journeys` },
          {
            text: 'API Guide',
            collapsed: true,
            items: [
              { text: 'Overview', link: `${BASE}/${version}/banking/data-sharing/api-guide` },
              { text: 'Pagination', link: `${BASE}/${version}/banking/data-sharing/api-guide/pagination` },
              { text: 'Encrypted FinanceRates', link: `${BASE}/${version}/banking/data-sharing/api-guide/finance-rates` },
            ],
          },
          {
            text: 'API Reference',
            collapsed: true,
            items: [
              apiRef('GET', '/accounts', `${BASE}/${version}/banking/data-sharing/open-api/accounts`),
              apiRef('GET', '/accounts/{AccountId}', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId`),
              apiRef('GET', '/accounts/{AccountId}/balances', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-balances`),
              apiRef('GET', '/accounts/{AccountId}/beneficiaries', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-beneficiaries`),
              apiRef('GET', '/accounts/{AccountId}/direct-debits', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-direct-debits`),
              apiRef('GET', '/parties', `${BASE}/${version}/banking/data-sharing/open-api/parties`),
              apiRef('GET', '/accounts/{AccountId}/parties', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-parties`),
              apiRef('GET', '/accounts/{AccountId}/product', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-product`),
              apiRef('GET', '/accounts/{AccountId}/scheduled-payments', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-scheduled-payments`),
              apiRef('GET', '/accounts/{AccountId}/standing-orders', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-standing-orders`),
              apiRef('GET', '/accounts/{AccountId}/statements', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-statements`),
              apiRef('GET', '/accounts/{AccountId}/transactions', `${BASE}/${version}/banking/data-sharing/open-api/accounts-AccountId-transactions`),
            ],
          },
        ],
      },
      {
        text: 'Payments (Service Initiation)',
        collapsed: true,
        items: [
          { text: 'Overview',  link: `${BASE}/${version}/banking/service-initiation/`},
          {
            text: 'Domestic Payments',
            collapsed: true,
            items: [
              { text: 'Overview', link: `${BASE}/${version}/banking/service-initiation/domestic-payments/` },
              {
                text: 'Single Instant Payment',
                collapsed: true,
                items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/single-instant-payment`),
              },
              {
                text: 'Multi Payments',
                collapsed: true,
                items: [
                  { text: 'Variable On Demand', collapsed: true, items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/multi-payments/variable-on-demand`) },
                  { text: 'Fixed On Demand', collapsed: true, items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/multi-payments/fixed-on-demand`) },
                  { text: 'Variable Periodic Schedule', collapsed: true, items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/multi-payments/variable-periodic-schedule`) },
                  { text: 'Fixed Periodic Schedule', collapsed: true, items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/multi-payments/fixed-periodic-schedule`) },
                  { text: 'Variable Defined Schedule', collapsed: true, items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/multi-payments/variable-defined-schedule`) },
                  { text: 'Fixed Defined Schedule', collapsed: true, items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/multi-payments/fixed-defined-schedule`) },
                   { text: 'Delegated SCA', collapsed: true, items: multiPaymentItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/multi-payments/delegated-sca`) },
                ],
              },
              // Introduced in v2.2 — omitted from versions that predate it.
              ...(hasBulkBatchPayments(version)
                ? [{
                    text: 'Bulk and Batch Payments',
                    collapsed: true,
                    items: bulkBatchItems(`${BASE}/${version}/banking/service-initiation/domestic-payments/bulk-batch-payments`),
                  }]
                : []),
              // Apply to every domestic payment type, so they follow the types
              // rather than nesting under one. The URLs keep their original
              // overview/ segment: many pages link to them.
              { text: 'Payment Rails and Status', link: `${BASE}/${version}/banking/service-initiation/domestic-payments/overview/payment-status` },
              // Introduced in v2.2 — omitted from versions that predate it.
              ...(hasPaymentTiming(version)
                ? [{ text: 'Payment Timing', link: `${BASE}/${version}/banking/service-initiation/domestic-payments/overview/payment-timing` }]
                : []),
            ],
          },
          // Introduced in v3.0 — omitted from versions that predate it.
          ...(hasInternationalPayments(version)
            ? [{
                text: 'International Payments',
                collapsed: true,
                items: internationalPaymentsItems(`${BASE}/${version}/banking/service-initiation/international-payments`),
              }]
            : []),
          {
            text: 'Personal Identifiable Information',
            collapsed: true,
            items: [
              { text: 'Overview', link: `${BASE}/${version}/banking/service-initiation/personal-identifiable-information/` },
              { text: 'Debtor Account', link: `${BASE}/${version}/banking/service-initiation/personal-identifiable-information/debtor-account` },
              { text: 'Creditor', link: `${BASE}/${version}/banking/service-initiation/personal-identifiable-information/creditor` },
              { text: 'Risk', link: `${BASE}/${version}/banking/service-initiation/personal-identifiable-information/risk` },
              { text: 'API Schemas',
                collapsed: true,
                items: [
                { text: 'PII (Post /par)', link: `${BASE}/${version}/banking/service-initiation/personal-identifiable-information/api-schema/pii-par` },
                { text: 'PII (Post /payments)', link: `${BASE}/${version}/banking/service-initiation/personal-identifiable-information/api-schema/pii-payments` },
                ],
               },
            ],
          },
          {
            text: 'Multi Authorization', link: `${BASE}/${version}/banking/service-initiation/multi-authorization`,
          },
          {
            text: 'Refunds',
            collapsed: true,
            items: [
              { text: 'Requirements', link: `${BASE}/${version}/banking/service-initiation/refunds/requirements` },
              { text: 'API Guide', link: `${BASE}/${version}/banking/service-initiation/refunds/api-guide` },
            ],
          },
          {
            text: 'API Reference',
            collapsed: true,
            items: [
              apiRef('POST', '/payments', `${BASE}/${version}/banking/service-initiation/open-api/payments`),
              apiRef('GET', '/payments/{PaymentId}', `${BASE}/${version}/banking/service-initiation/open-api/payments-PaymentId`),
              apiRef('GET', '/payments', `${BASE}/${version}/banking/service-initiation/open-api/payments-idempotency`),
              apiRef('GET', '/payment-consents/{ConsentId}/refund', `${BASE}/${version}/banking/service-initiation/open-api/payment-consents-ConsentId-refund`),
            ],
          },
        ],
      },
      {
        text: 'Confirmation of Payee',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/${version}/banking/confirmation-of-payee` },
          { text: 'Requirements', link: `${BASE}/${version}/banking/confirmation-of-payee/requirements` },
          { text: 'User Experience', link: `${BASE}/${version}/banking/confirmation-of-payee/user-journeys` },
          { text: 'API Guide', link: `${BASE}/${version}/banking/confirmation-of-payee/api-guide` },
          {
            text: 'API Reference',
            collapsed: true,
            items: [
              apiRef('POST', '/discovery', `${BASE}/${version}/banking/confirmation-of-payee/open-api/discovery`),
              apiRef('POST', '/confirmation', `${BASE}/${version}/banking/confirmation-of-payee/open-api/confirmation`),
            ],
          },
        ],
      },
      {
        text: 'Products and Leads',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/${version}/banking/products-leads/` },
          { text: 'Requirements', link: `${BASE}/${version}/banking/products-leads/requirements` },
          { text: 'User Experience', link: `${BASE}/${version}/banking/products-leads/user-journeys` },
          { text: 'API Guide', link: `${BASE}/${version}/banking/products-leads/api-guide` },
          {
            text: 'API Reference',
            collapsed: true,
            items: [
              apiRef('GET', '/products', `${BASE}/${version}/banking/products-leads/open-api/products`),
              apiRef('POST', '/leads', `${BASE}/${version}/banking/products-leads/open-api/leads`),
            ],
          },
        ],
      },
      {
        text: 'ATMs',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/${version}/banking/atms` },
          { text: 'Requirements', link: `${BASE}/${version}/banking/atms/requirements` },
          { text: 'API Guide', link: `${BASE}/${version}/banking/atms/api-guide` },
          {
            text: 'API Reference',
            collapsed: true,
            items: [
              apiRef('GET', '/atms', `${BASE}/${version}/banking/atms/open-api/atms`),
            ],
          },
        ],
      },
    ],
  },

  {
    text: 'Insurance',
    collapsed: true,
    items: [
      { text: 'Overview', link: `${BASE}/${version}/insurance/` },
      {
        text: 'Data Sharing',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/${version}/insurance/data-sharing/` },
          { text: 'Requirements', link: `${BASE}/${version}/insurance/data-sharing/requirements` },
          { text: 'User Experience', link: `${BASE}/${version}/insurance/data-sharing/user-journeys` },
          {
            text: 'API Guide',
            collapsed: true,
            items: [
              { text: 'Overview', link: `${BASE}/${version}/insurance/data-sharing/api-guide/` },
              { text: 'Encrypted Premiums', link: `${BASE}/${version}/insurance/data-sharing/api-guide/premiums` },
            ],
          },
          {
            text: 'API Reference',
            collapsed: true,
            items: insuranceApiRef(`${BASE}/${version}/insurance/data-sharing/open-api`),
          },
        ],
      },
      {
        text: 'Quotation',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/${version}/insurance/quotation/` },
          { text: 'Requirements', link: `${BASE}/${version}/insurance/quotation/requirements` },
          { text: 'Quote Types (New / Renewal / Switch)', link: `/tech/lfi-api-hub/${version}/insurance/quotation/quote-types` },
          { text: 'User Journeys', link: `${BASE}/${version}/insurance/quotation/user-journeys` },
          {
            text: 'API Guide',
            collapsed: true,
            items: [
              { text: 'Overview & Event Schema', link: `${BASE}/${version}/insurance/quotation/api-guide/` },
              { text: 'LFI-Led Flow', link: `${BASE}/${version}/insurance/quotation/api-guide/lfi-led` },
              { text: 'TPP-Led Flow', link: `${BASE}/${version}/insurance/quotation/api-guide/tpp-led` },
            ],
          },
          {
            text: 'API Reference',
            collapsed: true,
            items: insuranceQuotationApiRef(`${BASE}/${version}/insurance/quotation/open-api`),
          },
        ],
      },
    ],
  },

  {
    text: 'Event Notifications & Webhooks',
    collapsed: true,
    items: [
      { text: 'Overview', link: `${BASE}/${version}/webhooks/` },
      {
        text: 'Consent Status',
        collapsed: true,
        items: [
          { text: 'API Guide', link: `${BASE}/${version}/webhooks/consent-status/api-guide` },
          {
            text: 'API Referrence',
            collapsed: true,
            items: [
              apiRef('POST', '[consent status]', `${BASE}/${version}/webhooks/consent-status/open-api`),
            ],
          },
        ],
      },
      {
        text: 'Payment Status',
        collapsed: true,
        items: [
          { text: 'API Guide', link: `${BASE}/${version}/webhooks/payment-status/api-guide` },
          {
            text: 'API Referrence',
            collapsed: true,
            items: [
              apiRef('POST', '[payment status]', `${BASE}/${version}/webhooks/payment-status/open-api`),
            ],
          },
        ],
      },
      {
        text: 'Insurance Quote Status',
        collapsed: true,
        items: [
          { text: 'API Guide', link: `${BASE}/${version}/webhooks/insurance-status/api-guide` },
          {
            text: 'API Referrence',
            collapsed: true,
            items: [
              apiRef('POST', '[insurance quote status]', `${BASE}/${version}/webhooks/insurance-status/open-api`),
            ],
          },
        ],
      },
    ],
  },

  {
    text: 'Testing & Certification',
    collapsed: true,
    items: [
      {
        text: 'Required Certifications',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/production/testing-certification/overview` },
          {
            text: 'Functional Evidence',
            collapsed: true,
            items: [
              { text: 'Bank Data Sharing', link: `${BASE}/production/testing-certification/functional/bank-data-sharing` },
              { text: 'Domestic Payments', link: `${BASE}/production/testing-certification/functional/domestic-payments` },
              { text: 'Confirmation of Payee', link: `${BASE}/production/testing-certification/functional/confirmation-of-payee` },
              { text: 'Insurance Data Sharing', link: `${BASE}/production/testing-certification/functional/insurance-data-sharing` },
            ],
          },
          { text: 'User Experience Evidence', link: `${BASE}/production/testing-certification/user-experience` },
          { text: 'FAPI Conformance', link: `${BASE}/production/testing-certification/fapi` },
          { text: 'Security Validation', link: `${BASE}/production/testing-certification/security-validation` },
        ],
      },
      {
        text: 'Optional Certifications',
        collapsed: true,
        items: [
          { text: 'Overview', link: `${BASE}/production/testing-certification/optional/overview` },
          { text: 'Access Encrypted Resource Data', link: `${BASE}/production/testing-certification/optional/access-encrypted-resource-data` },
        ],
      },
      { text: 'Production Live Proving', link: `${BASE}/production/live-proving` },
    ],
  },
]

/**
 * Reactive TPP Standards sidebar that follows the selected version. Unversioned
 * entries (trust framework, registration, security, certification) are shared
 * across versions and carry no version segment.
 */
export function useTppSidebar(): ComputedRef<SidebarItem[]> {
  const { selectedVersion } = useSelectedVersion()
  return computed(() => buildTppSidebar(selectedVersion.value))
}
