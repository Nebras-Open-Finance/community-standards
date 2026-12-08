<script setup>
import { useMermaidDiagram } from '@/composables/useMermaidDiagram'


const mermaidDefinition = `
sequenceDiagram
    participant Hub as API Hub
    participant LFI as LFI
    participant AANI as AANI

    Note over LFI: POST /payments returned 201 {Status: Pending}<br/>Screening passed — within 3 s of the 201
    LFI->>AANI: Submit pacs.008

    opt SHOULD — on submission, without waiting for AANI
        LFI->>Hub: PATCH /payment-log/{id} {Status: AcceptedSettlementCompleted}
        Hub-->>LFI: 204
    end

    alt Positive Account Verification Response
        AANI-->>LFI: pacs.002 accepted + paymentTransactionId
        LFI->>Hub: PATCH /payment-log/{id} {Status: AcceptedWithoutPosting}
        Hub-->>LFI: 204
    else pacs.002 rejection
        AANI-->>LFI: pacs.002 rejected
        LFI->>Hub: PATCH /payment-log/{id} {Status: Rejected, code: AANI.AM04}
        Hub-->>LFI: 204
    end
`

const { containerRef: mermaidContainer } = useMermaidDiagram(mermaidDefinition, 'aani-status-mapping-diagram')
</script>

<template>
  <div class="diagram-wrapper">
    <div ref="mermaidContainer" class="mermaid-container"></div>
  </div>
</template>
