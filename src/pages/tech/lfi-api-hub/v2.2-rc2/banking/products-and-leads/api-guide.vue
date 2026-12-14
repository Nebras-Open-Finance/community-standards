<route lang="yaml">
meta:
  title: Products & Leads — API Guide
</route>

<script setup lang="ts">
const exampleProductsRequest = `GET /products?ProductCategory=SavingsAccount&page=1&page-size=100
`

const exampleProductsResponse = `{
  "data": [
    {
      "LFIId": "lfi-001",
      "LFIBrandId": "lfi-001-brand-01",
      "Products": [
        {
          "ProductId": "SAV-001",
          "ProductName": "Everyday Saver",
          "ProductCategory": "SavingsAccount",
          "Description": "An instant-access savings account paying a variable rate.",
          "LastUpdatedDateTime": "2026-11-01T08:00:00Z",
          "IsShariaCompliant": false,
          "IsSalaryTransferRequired": false,
          "DenominationCurrency": "AED",
          "Links": {
            "ApplicationUri": "https://www.example-bank.ae/apply/everyday-saver",
            "KfsUri": "https://www.example-bank.ae/kfs/everyday-saver.pdf"
          },
          "Eligibility": {
            "ResidenceStatus": [{ "Type": "UaeResident" }],
            "CustomerType": [{ "Type": "Retail" }],
            "Age": [{ "Type": "MinimumAge", "Value": 18 }]
          },
          "Channels": [{ "Type": "MobileApp" }, { "Type": "Branch" }],
          "Product": {
            "SavingsAccount": {
              "Type": "Savings",
              "MinimumBalance": { "Amount": "3000.00", "Currency": "AED" },
              "Charges": [
                {
                  "Type": "BalanceFallBelow",
                  "Name": "Minimum balance fee",
                  "Description": "Charged monthly when the average balance falls below AED 3,000.",
                  "Charge": [{ "Amount": { "Amount": "25.00", "Currency": "AED" } }]
                }
              ]
            },
            "DepositRates": {
              "RateType": "VariableInterest",
              "RateDetails": [
                {
                  "RateCategory": "Standard",
                  "AnnualRate": 1.5,
                  "CalculationMethod": "DailyClosingBalance",
                  "CalculationFrequency": "Daily",
                  "ApplicationFrequency": "Monthly"
                }
              ]
            }
          }
        }
      ]
    }
  ],
  "meta": {
    "totalPages": 1,
    "totalRecords": 1
  }
}
`

const exampleLeadRequest = `{
  "data": {
    "Name": {
      "GivenName": "Ibrahim",
      "LastName": "Al Suwaidi"
    },
    "Email": "ibrahim@example.com",
    "PhoneNumber": "+971501234567",
    "EmiratesId": "784-1990-1234567-1",
    "MarketingOptOut": true,
    "ProductCategories": ["SavingsAccount"],
    "LeadInformation": "Interested in the Everyday Saver account. Prefers a call after 5pm."
  }
}
`

const exampleLeadResponse = `{
  "data": {
    "LeadId": "lead-7f3c2a10",
    "Name": {
      "GivenName": "Ibrahim",
      "LastName": "Al Suwaidi"
    },
    "Email": "ibrahim@example.com",
    "PhoneNumber": "+971501234567",
    "EmiratesId": "784-1990-1234567-1",
    "MarketingOptOut": true,
    "ProductCategories": ["SavingsAccount"],
    "LeadInformation": "Interested in the Everyday Saver account. Prefers a call after 5pm."
  }
}
`

const exampleLeadRejection = `{
  "errorCode": "Consent.BusinessRuleViolation",
  "errorMessage": "PhoneNumber is required to follow up this lead."
}
`
</script>

<template>
  <div class="ed-doc">
    <section class="ed-doc__hero">
      <div class="ed-doc__inner">
        <div class="ed-doc__eyebrow">
          <span class="ed-doc__eyebrow-dash" />
          LFI · Banking · Products &amp; Leads
        </div>
        <h1 class="ed-doc__title">
          Products &amp; Leads &mdash; API Guide
          <span class="ed-doc__read">7 min read</span>
        </h1>
        <p class="ed-doc__lede">
          Products &amp; Leads lets a TPP show a customer the retail banking products you publicly
          offer and, when the customer asks to be contacted, pass you a lead. The API Hub calls two
          Ozone Connect endpoints on the TPP's behalf: your
          <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/open-api/products" class="endpoint"><span class="http-method http-method--get">GET</span><code>/products</code></a>
          endpoint to retrieve your catalogue, and your
          <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/open-api/leads" class="endpoint"><span class="http-method http-method--post">POST</span><code>/leads</code></a>
          endpoint to deliver a lead.
        </p>
        <p class="ed-doc__lede">
          Neither endpoint is consent-based. The rules your endpoints must follow are in the
          <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/requirements">Products &amp; Leads Requirements</a>.
          This guide covers how the API Hub calls you and the request and response shape of each
          endpoint. The API reference for each endpoint holds the full schema, and the Field Mapping
          pages, starting with
          <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/field-mapping/products"><code>GET /products</code></a>,
          show what the TPP receives for each field you return.
        </p>
      </div>
    </section>

    <EdSectionBand
      id="sequence-flow"
      num="01"
      color="var(--at-gold)"
      eyebrow="API Sequence Flow"
      title="End-to-end Products & Leads"
      tone="cream"
    >
      <APIFlowViewer title="Products & Leads API Flow">
        <APIFlowsProductsLeads />
      </APIFlowViewer>

      <EdProse>
        A TPP sends a separate request to each LFI it wants products from. The API Hub does not
        broadcast one request to several LFIs, so every request your Ozone Connect endpoints receive
        concerns your catalogue alone.
      </EdProse>
      <EdProse>
        The envelope is cased differently on each side of the API Hub. Your Ozone Connect endpoints
        receive and return a lowercase <code>data</code> envelope. The TPP sends and receives
        <code>Data</code>, and the API Hub converts between the two.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="what-to-publish"
      num="02"
      color="var(--at-teal)"
      eyebrow="What to publish"
      title="Your public retail catalogue"
      tone="surface"
    >
      <EdProse>
        Your
        <span class="endpoint"><span class="http-method http-method--get">GET</span><code>/products</code></span>
        response is your public catalogue: the products you offer to new retail customers today. It
        is not customer data. It does not relate to any customer or account, and the request that
        retrieves it carries no customer information.
      </EdProse>

      <EdRefTable>
        <table>
          <thead><tr><th>Return</th><th>Do not return</th></tr></thead>
          <tbody>
            <tr><td>Products offered to the Consumer (retail) segment</td><td>SME and Corporate products</td></tr>
            <tr><td>Products publicly offered through one or more of your channels, including products restricted to customers who meet published eligibility criteria (e.g. members of the UAE Armed Forces)</td><td>Invitation-only or private products, offered to selected individuals on criteria that are not public or are commercially sensitive</td></tr>
            <tr><td>Products currently open to new customers</td><td>Closed (back-book) products that are no longer offered</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <EdProse>Each in-scope product belongs to one of five categories:</EdProse>

      <EdRefTable>
        <table>
          <thead><tr><th>Product</th><th><code>ProductCategory</code></th><th>Detail object</th></tr></thead>
          <tbody>
            <tr><td>Personal current accounts</td><td><code>CurrentAccount</code></td><td><code>Product.CurrentAccount</code></td></tr>
            <tr><td>Savings accounts</td><td><code>SavingsAccount</code></td><td><code>Product.SavingsAccount</code></td></tr>
            <tr><td>Personal credit cards</td><td><code>CreditCard</code></td><td><code>Product.CreditCard</code></td></tr>
            <tr><td>Personal finance</td><td><code>Finance</code></td><td><code>Product.Finance</code></td></tr>
            <tr><td>Personal home mortgages</td><td><code>Mortgage</code></td><td><code>Product.Mortgage</code></td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <EdProse>
        A product an existing customer already holds reaches TPPs through Bank Data Sharing, with
        the customer's consent, via your
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/data-sharing/open-api/accounts-AccountId-products" class="endpoint"><span class="http-method http-method--get">GET</span><code>/accounts/{accountId}/products</code></a>
        endpoint, not through this API.
      </EdProse>

      <h3 class="ed-doc__subhead">Applications</h3>
      <EdProse>
        When a customer chooses to apply, the TPP sends them to the application channel you publish
        in the product's <code>Links</code>. The application itself happens in your own channels.
        Treat an application from a customer who arrives via a TPP in the same way as one made
        through your own channels. Do not add rates or fees because it came from a TPP, and do not
        require the TPP to pass you customer data before the customer can apply.
      </EdProse>

      <EdProse>
        See
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/requirements#catalogue-scope">Catalogue Scope</a>
        and
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/requirements#product-applications">Product Applications</a>
        for the normative rules.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="conventions"
      num="03"
      color="var(--at-teal-deep)"
      eyebrow="How the API Hub calls you"
      title="Shared conventions for both endpoints"
      tone="cream"
    >
      <EdProse>
        A TPP holding the <strong>BDSP</strong> role calls the API Hub with a
        <code>client_credentials</code> token, and only while a customer is in a live session with
        the TPP. Before it calls your Ozone Connect endpoints, the API Hub validates the TPP's token
        and role and validates the request against the OpenAPI schema. Your LFI does not re-validate
        them.
      </EdProse>
      <EdProse>
        No consent is involved, so the request carries no <code>o3-consent-id</code> or
        <code>o3-psu-identifier</code> header and identifies no customer to you.
      </EdProse>

      <h3 id="common-request-headers" class="ed-doc__subhead">Common request headers</h3>
      <EdProse>Both endpoints receive the same headers from the API Hub.</EdProse>
      <EdRefTable>
        <table>
          <thead><tr><th>Header</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>o3-provider-id</code></td><td>Yes</td><td>Identifier for your LFI registered in the Hub</td></tr>
            <tr><td><code>o3-caller-org-id</code></td><td>Yes</td><td>Organisation ID of the TPP making the underlying request</td></tr>
            <tr><td><code>o3-caller-client-id</code></td><td>Yes</td><td>OIDC client ID of the TPP application</td></tr>
            <tr><td><code>o3-caller-software-statement-id</code></td><td>Yes</td><td>Software statement ID of the TPP application</td></tr>
            <tr><td><code>o3-api-uri</code></td><td>Yes</td><td>The parameterised URL of the API being called by the TPP</td></tr>
            <tr><td><code>o3-api-operation</code></td><td>Yes</td><td>The HTTP method of the operation carried out by the TPP (e.g. <code>GET</code>)</td></tr>
            <tr><td><code>o3-ozone-interaction-id</code></td><td>Yes</td><td>Hub-generated interaction ID. Equals <code>o3-caller-interaction-id</code> if the TPP provided one</td></tr>
            <tr><td><code>o3-caller-interaction-id</code></td><td>No</td><td>Interaction ID passed in by the TPP, if present</td></tr>
            <tr><td><code>x-fapi-customer-ip-address</code></td><td>Yes</td><td>The customer's IP address, passed through from the TPP's request. It shows that the customer is in a live session with the TPP</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h3 class="ed-doc__subhead">Response envelope</h3>
      <EdProse>
        Responses are <code>application/json</code>. The envelope is lowercase (<code>data</code>,
        and <code>meta</code> on
        <span class="endpoint"><span class="http-method http-method--get">GET</span><code>/products</code></span>),
        and the fields inside it are PascalCase. Return it exactly as the OpenAPI specification
        defines it, because the API Hub builds the TPP-facing response from it.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="get-products"
      num="04"
      color="var(--at-blue-deep, #1d4ed8)"
      eyebrow="GET /products"
      title="Return your product catalogue"
      tone="surface"
    >
      <div class="ed-doc__endpoint">
        <span class="http-badge http-get">GET</span>
        <code class="ed-doc__endpoint-path">/products</code>
      </div>

      <EdProse>
        Backs the TPP request
        <code>GET https://rs1.LFICODE.apihub.openfinance.ae/open-finance/product/v2.2/products</code>.
        Return your catalogue filtered, sorted and paged as the query parameters request.
      </EdProse>

      <h3 class="ed-doc__subhead">Request headers</h3>
      <EdProse>See <a href="#common-request-headers">Common request headers</a>.</EdProse>

      <h3 class="ed-doc__subhead">Query parameters</h3>
      <EdRefTable>
        <table>
          <thead><tr><th>Parameter</th><th>Required</th><th>Default</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>ProductCategory</code></td><td>No</td><td>&mdash;</td><td>Return only products in this category: <code>CurrentAccount</code>, <code>SavingsAccount</code>, <code>CreditCard</code>, <code>Finance</code>, or <code>Mortgage</code></td></tr>
            <tr><td><code>IsShariaCompliant</code></td><td>No</td><td>&mdash;</td><td>Return only products whose <code>IsShariaCompliant</code> matches</td></tr>
            <tr><td><code>LastUpdatedDateTime</code></td><td>No</td><td>&mdash;</td><td>Return only products updated after this date and time. It carries an explicit offset (e.g. <code>Z</code> or <code>+04:00</code>): apply it, so that two encodings of the same instant filter identically</td></tr>
            <tr><td><code>SortField</code></td><td>No</td><td><code>LastUpdatedDateTime</code></td><td>Sort by <code>LastUpdatedDateTime</code> or <code>ProductId</code></td></tr>
            <tr><td><code>SortOrder</code></td><td>No</td><td><code>asc</code></td><td><code>asc</code> or <code>desc</code></td></tr>
            <tr><td><code>page</code></td><td>Yes</td><td><code>1</code></td><td>Page number for paginated results</td></tr>
            <tr><td><code>page-size</code></td><td>Yes</td><td><code>100</code></td><td>Number of records per page</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <EdCode :code="exampleProductsRequest" lang="http" filename="example request" />

      <h3 class="ed-doc__subhead">Response</h3>
      <EdProse>
        Return <code>200</code> with a <code>data</code> array. Each entry groups the products you
        offer under one brand. If no product matches the request, return <code>200</code> with an
        empty <code>data</code> array. Do not return <code>404</code>.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Required fields</h4>
      <EdRefTable>
        <table>
          <thead><tr><th>Field</th><th>Type</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>data[].LFIId</code></td><td>string</td><td>Your identifier within UAE Open Finance</td></tr>
            <tr><td><code>data[].LFIBrandId</code></td><td>string</td><td>Identifier of the brand the products are offered under</td></tr>
            <tr><td><code>data[].Products</code></td><td>array</td><td>The products offered under that brand</td></tr>
            <tr><td><code>Products[].ProductId</code></td><td>string</td><td>Unique to the product within your catalogue</td></tr>
            <tr><td><code>Products[].ProductName</code></td><td>string</td><td>The product's display name</td></tr>
            <tr><td><code>Products[].ProductCategory</code></td><td>string</td><td>One of the five categories in <a href="#what-to-publish">What to publish</a></td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <EdProse>Every product MUST also include:</EdProse>
      <EdBullets>
        <li>
          <strong>The detail object for its category</strong> under <code>Product</code>, e.g.
          <code>Product.SavingsAccount</code> for a <code>SavingsAccount</code> product.
        </li>
        <li>
          <strong>At least one application channel</strong> in <code>Links</code>:
          <code>ApplicationUri</code>, <code>ApplicationPhoneNumber</code>,
          <code>ApplicationEmail</code>, or <code>ApplicationDescription</code>. Populate
          <code>ApplicationUri</code> if you want customers redirected to your application site, because
          TPPs treat it as the preferred channel.
        </li>
        <li>
          <strong><code>LastUpdatedDateTime</code> and <code>IsShariaCompliant</code></strong>. The
          <code>LastUpdatedDateTime</code> and <code>IsShariaCompliant</code> filters, and the default
          sort, depend on them.
        </li>
        <li>
          <strong>An explicit offset on every date and time</strong>.
          <code>EffectiveFromDateTime</code>, <code>EffectiveToDateTime</code> and
          <code>LastUpdatedDateTime</code> MUST carry an offset, and SHOULD be in UTC (e.g.
          <code>2027-07-22T00:00:00Z</code>). Do not use <code>-00:00</code>.
        </li>
      </EdBullets>
      <EdProse>
        Populate every other field you hold, including rates, charges, eligibility, features and
        links, so that TPPs can present and compare the product accurately.
      </EdProse>
      <EdProse>
        For Sharia-compliant products, v2.2 adds <code>Product.ExpectedProfitRates</code>,
        <code>Product.ShariaFinanceRates</code>, <code>Product.TakafulRequired</code> and
        <code>Product.TakafulDescription</code>, and <code>ProfitCalculationMethod</code> on charge
        components. All of them are optional. Where you offer Islamic products, describe them with
        these fields rather than approximating them in the interest-based ones. See
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/requirements#retrieve-products">Retrieve Products</a>
        and
        <a href="/tech/release-notes-and-erratas/changelog/v2.2-rc2/#v2.1-to-v2.2-change-29">changelog &sect;29</a>.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>meta</code></h4>
      <EdRefTable>
        <table>
          <thead><tr><th>Field</th><th>Type</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>totalPages</code></td><td>number</td><td>Number of pages in the full filtered result set at the requested <code>page-size</code></td></tr>
            <tr><td><code>totalRecords</code></td><td>number</td><td>Number of records in the full filtered result set</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example response</h4>
      <EdCode :code="exampleProductsResponse" lang="json" filename="200 OK" />

      <EdProse>
        See the
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/open-api/products">GET <code>/products</code> API Reference</a>
        for the full schema, including the rate, charge, tenor, asset-backed and rewards structures.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="post-leads"
      num="05"
      color="var(--at-navy)"
      eyebrow="POST /leads"
      title="Record a customer lead"
      tone="cream"
    >
      <div class="ed-doc__endpoint">
        <span class="http-badge http-post">POST</span>
        <code class="ed-doc__endpoint-path">/leads</code>
      </div>

      <EdProse>
        Backs the TPP request
        <code>POST https://rs1.LFICODE.apihub.openfinance.ae/open-finance/product/v2.2/leads</code>.
        The TPP submits a lead when a customer asks you to contact them about your products. The
        API Hub forwards the lead to you and does not retain it, so once you have responded your
        systems hold the only copy.
      </EdProse>

      <h3 class="ed-doc__subhead">Request headers</h3>
      <EdProse>See <a href="#common-request-headers">Common request headers</a>.</EdProse>

      <h3 class="ed-doc__subhead">Request body</h3>
      <EdProse>
        <code>Content-Type: application/json</code>. The body is plain JSON, not a JWS or JWE. The
        customer's personal data is not encrypted at the application layer. It is protected in
        transit by the mTLS connection between the API Hub and your Ozone Connect endpoints.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>data</code></h4>
      <EdRefTable>
        <table>
          <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>Name</code></td><td>object</td><td>Yes</td><td>The customer's name, in one of three shapes &mdash; see below</td></tr>
            <tr><td><code>Email</code></td><td>string (email)</td><td>Conditional</td><td>The customer's email address. At least one of <code>Email</code> and <code>PhoneNumber</code> is present</td></tr>
            <tr><td><code>EmiratesId</code></td><td>string</td><td>Yes</td><td>The customer's Emirates ID number, matching <code>^784-?[0-9]{4}-?[0-9]{7}-?[0-9]{1}$</code>. The hyphens are optional, so the same ID can arrive in either form</td></tr>
            <tr><td><code>MarketingOptOut</code></td><td>boolean</td><td>Yes</td><td>Whether the customer has opted out of marketing communications</td></tr>
            <tr><td><code>ProductCategories</code></td><td>string[]</td><td>Yes</td><td>The product categories the customer is interested in</td></tr>
            <tr><td><code>PhoneNumber</code></td><td>string</td><td>Conditional</td><td>The customer's phone number in E.164 format (e.g. <code>+971501234567</code>). At least one of <code>Email</code> and <code>PhoneNumber</code> is present</td></tr>
            <tr><td><code>Nationality</code></td><td>string</td><td>No</td><td>The customer's nationality</td></tr>
            <tr><td><code>ResidentialAddress</code></td><td>object</td><td>No</td><td>The customer's address. <code>AddressLine</code> (1&ndash;7 lines, ISO 20022 <code>PostalAddress27</code> character set) and <code>Country</code> (ISO 3166-1 alpha-2) are required when it is present</td></tr>
            <tr><td><code>LeadInformation</code></td><td>string</td><td>No</td><td>Free text from the customer about what they want to discuss</td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>Name</code></h4>
      <EdProse><code>Name</code> takes exactly one of these shapes:</EdProse>
      <EdRefTable>
        <table>
          <thead><tr><th>Shape</th><th>Fields</th><th>Length</th><th>Characters</th></tr></thead>
          <tbody>
            <tr><td>Given and last name</td><td><code>GivenName</code> and <code>LastName</code></td><td>1&ndash;70 characters each</td><td>Latin letters, space, apostrophe, period, hyphen</td></tr>
            <tr><td>Full name</td><td><code>FullName</code></td><td>1&ndash;140 characters</td><td>Latin letters, space, apostrophe, period, hyphen</td></tr>
            <tr><td>Business name</td><td><code>BusinessName</code></td><td>1&ndash;140 characters</td><td>As above, plus digits, ampersand, comma, parentheses, forward slash</td></tr>
          </tbody>
        </table>
      </EdRefTable>
      <EdProse>
        The API Hub rejects a lead that does not match these constraints before it reaches you. See
        <a href="/tech/release-notes-and-erratas/changelog/v2.2-rc2/#v2.1-to-v2.2-change-9">changelog &sect;9</a>.
      </EdProse>
      <EdProse>
        A lead carries <code>Email</code>, <code>PhoneNumber</code>, or both. See <a href="/tech/release-notes-and-erratas/changelog/v2.2-rc2/#v2.1-to-v2.2-change-27">changelog &sect;27</a>.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example request</h4>
      <EdCode :code="exampleLeadRequest" lang="json" filename="request body" />

      <h3 class="ed-doc__subhead">Response</h3>
      <EdProse>
        Record the lead and return <code>201</code>. The response <code>data</code> MUST include
        <code>LeadId</code>, a unique identifier you assign to the lead, together with
        <code>Name</code>, <code>EmiratesId</code> and <code>MarketingOptOut</code> as received, and
        at least one of <code>Email</code> and <code>PhoneNumber</code>, matching the lead as
        received. You MAY also return the other fields from the request. The API Hub returns <code>LeadId</code> to the TPP. The response
        <code>EmiratesId</code> MUST match the same pattern as the request, so return the value as you
        received it.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small">Example response</h4>
      <EdCode :code="exampleLeadResponse" lang="json" filename="201 Created" />

      <h3 id="rejecting-a-lead" class="ed-doc__subhead">Rejecting a lead you cannot follow up</h3>
      <EdProse>
        The API Hub has already validated the lead against the schema, including the Emirates ID
        pattern and the character sets above, so the required fields are always present and well
        formed. One of <code>Email</code> and <code>PhoneNumber</code> may be absent, though never both,
        and the optional fields (<code>Nationality</code>, <code>ResidentialAddress</code> and
        <code>LeadInformation</code>) may be absent. If you cannot
        follow up the lead without a detail the TPP did not supply, or cannot process a field in the
        format supplied, you MAY reject the lead with <code>400</code>.
      </EdProse>
      <EdProse>
        Reject a lead only when you cannot follow it up without the detail, for example when you
        follow up by phone and <code>PhoneNumber</code> is absent. Every lead carries
        <code>Email</code> or <code>PhoneNumber</code>, so where you can follow up without the detail,
        accept the lead and ask the customer for it when you contact them.
      </EdProse>
      <EdRefTable>
        <table>
          <thead><tr><th>Condition</th><th><code>errorCode</code></th><th>Example <code>errorMessage</code></th></tr></thead>
          <tbody>
            <tr><td>A detail you need to follow up the lead is missing</td><td><code>Consent.BusinessRuleViolation</code></td><td><code>PhoneNumber is required to follow up this lead.</code></td></tr>
            <tr><td>A field is present but in a format you cannot process</td><td><code>Body.InvalidFormat</code></td><td><code>PhoneNumber is not a valid phone number.</code></td></tr>
          </tbody>
        </table>
      </EdRefTable>
      <EdProse>
        The API Hub passes your <code>errorCode</code> and <code>errorMessage</code> to the TPP as
        <code>Code</code> and <code>Message</code>. The TPP uses them to correct the lead and resubmit
        it, so <code>errorMessage</code> MUST name every missing or invalid field by its name in the
        lead, e.g. <code>PhoneNumber and ResidentialAddress are required to follow up this lead.</code>
        Name the field, not its value.
      </EdProse>
      <EdProse>
        Do not record a rejected lead. If the TPP resubmits it with the field supplied or corrected,
        treat the resubmission as a new lead.
      </EdProse>
      <EdCode :code="exampleLeadRejection" lang="json" filename="400 Bad Request" />

      <EdNote type="info" title="Following up the lead">
        <p>
          Contact the customer about the requested <code>ProductCategories</code> within 30 days of
          receiving the lead. Where <code>MarketingOptOut</code> is <code>true</code>, use the details
          only to follow up on this request, not for marketing. See
          <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/requirements#create-a-lead">Create a Lead</a>.
        </p>
      </EdNote>

      <EdProse>
        See the
        <a href="/tech/lfi-api-hub/v2.2-rc2/banking/products-and-leads/open-api/leads">POST <code>/leads</code> API Reference</a>
        for the full schema.
      </EdProse>
    </EdSectionBand>

    <EdSectionBand
      id="error-responses"
      num="06"
      color="var(--at-gold)"
      eyebrow="Error responses"
      title="When and how to return an error"
      tone="surface"
    >
      <EdProse>
        Return an error only when you cannot process the request. A well-formed
        <span class="endpoint"><span class="http-method http-method--get">GET</span><code>/products</code></span>
        request that matches no products is not an error. Every error body MUST include
        <code>errorCode</code> and <code>errorMessage</code>. The API Hub maps your error response to
        the TPP standard.
      </EdProse>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>400</code> &mdash; Bad request</h4>
      <EdProse>
        The API Hub validates every request against the OpenAPI schema before calling you, so format
        errors rarely reach your Ozone Connect endpoints.
      </EdProse>
      <EdRefTable>
        <table>
          <thead><tr><th><code>errorCode</code></th><th>When to use</th></tr></thead>
          <tbody>
            <tr><td><code>Resource.InvalidFormat</code></td><td>A query parameter cannot be processed</td></tr>
            <tr><td><code>Body.InvalidFormat</code></td><td>The request body cannot be processed, including a lead field in a format you cannot process &mdash; see <a href="#rejecting-a-lead">Rejecting a lead</a></td></tr>
            <tr><td><code>Consent.BusinessRuleViolation</code></td><td>A lead is missing a detail you need to follow it up &mdash; see <a href="#rejecting-a-lead">Rejecting a lead</a></td></tr>
          </tbody>
        </table>
      </EdRefTable>

      <h4 class="ed-doc__subhead ed-doc__subhead--small"><code>500</code> &mdash; Internal server error</h4>
      <EdRefTable>
        <table>
          <thead><tr><th><code>errorCode</code></th><th>When to use</th></tr></thead>
          <tbody>
            <tr><td><code>GenericRecoverableError</code></td><td>An internal error prevented the request from completing, and a retry may succeed</td></tr>
            <tr><td><code>GenericError</code></td><td>An internal error prevented the request from completing, and a retry will not succeed</td></tr>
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

.ed-doc__endpoint {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.5rem 0 1.5rem;
}
.ed-doc__endpoint-path {
  font-family: var(--at-mono);
  font-size: 0.95rem;
  background: var(--at-surface);
  padding: 0.35rem 0.6rem;
  border: 1px solid var(--at-grid-line);
  color: var(--at-navy-deep);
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
