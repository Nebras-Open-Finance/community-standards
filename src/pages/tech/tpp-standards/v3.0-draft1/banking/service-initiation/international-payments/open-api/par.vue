<route lang="yaml">
meta:
  title: Pushed Authorization Request endpoint
</route>

<script setup lang="ts">
const overrideServers = [
  { url: 'https://as1.[LFICODE].apihub.openfinance.ae' },
  { url: 'https://as1.[LFICODE].preprod.apihub.openfinance.ae' },
  { url: 'https://as1.[LFICODE].sandbox.apihub.openfinance.ae' },
]
</script>

<template>
  <EndpointPage
    eyebrow="TPP · Banking · Service Initiation · International Payments"
    title="Pushed Authorization Request endpoint"
    version="v3.0-draft1"
    method="POST"
    path="/par"
  >
    <RedocWrapper
      spec="/openapi/v3.0-draft1/standards/uae-authorization-endpoints-openapi.yaml"
      filterPath="/par"
      :overrideServers="overrideServers"
    />
  </EndpointPage>
</template>
