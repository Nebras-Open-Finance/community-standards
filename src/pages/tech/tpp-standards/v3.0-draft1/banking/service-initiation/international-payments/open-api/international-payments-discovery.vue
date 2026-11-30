<route lang="yaml">
meta:
  title: Discover the International Payments the LFI supports
</route>

<script setup lang="ts">
const overrideServers = [
  { url: 'https://rs1.[LFICODE].apihub.openfinance.ae/open-finance/payment/v3.0' },
  { url: 'https://rs1.[LFICODE].preprod.apihub.openfinance.ae/open-finance/payment/v3.0' },
  { url: 'https://rs1.altareq1.sandbox.apihub.openfinance.ae/open-finance/payment/v3.0' },
]
</script>

<template>
  <EndpointPage
    eyebrow="TPP · Banking · Service Initiation · International Payments"
    title="Discover the International Payments the LFI supports"
    version="v3.0-draft1"
    method="GET"
    path="/international-payments-discovery"
  >
    <RedocWrapper
      spec="/openapi/v3.0-draft1/standards/uae-bank-initiation-openapi.yaml"
      filterPath="/international-payments-discovery"
      filterMethod="get"
      :overrideServers="overrideServers"
    />
  </EndpointPage>
</template>
