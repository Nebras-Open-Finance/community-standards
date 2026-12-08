<template>
  <div
    class="cms-frame"
    :class="{ 'cms-lfi': isLfi, 'cmi-dark': dark }"
    :style="headerColor ? { '--cmi-header-color': headerColor } : undefined"
  >
    <div class="cms-bar">
      <div class="cms-bar-bg"></div>
      <svg class="cms-bar-arrow" width="24" height="24" viewBox="0 0 24 24" fill="none"
        xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M14.5 5.5L8.5 12L14.5 18.5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"
          stroke-linejoin="round" />
      </svg>
      <div class="cms-bar-title">{{ barTitle }}</div>
      <AuthThemeToggle v-if="themeToggle" :dark="dark" @toggle="emit('update:dark', !dark)" />
    </div>

    <div class="cms-body">
      <div class="cms-page-title">Settings</div>

      <div class="cms-group">
        <div class="cms-group-label">Account</div>
        <div class="cms-card">
          <div v-for="row in accountRows" :key="row" class="cms-row">
            <span class="cms-row-text">{{ row }}</span>
            <svg class="cms-row-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
              aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </div>
        </div>
      </div>

      <div class="cms-group">
        <button type="button" class="cms-card cms-altareq" @click="emit('open')">
          <span class="cms-altareq-title">AlTareq Connections</span>
          <svg class="cms-altareq-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
            aria-hidden="true">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>

      <div class="cms-group">
        <div class="cms-group-label">Support</div>
        <div class="cms-card">
          <div v-for="row in supportRows" :key="row" class="cms-row">
            <span class="cms-row-text">{{ row }}</span>
            <svg class="cms-row-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
              aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
// Settings screen of an LFI or TPP app, showing where the customer finds the
// Consent Management Interface: a section labelled "AlTareq Connections".
// Sits beside ConsentManagementConnections (the screen it opens) and shares its
// frame size, top bar and dark theme so the two read as one journey.
import { computed } from 'vue'
import AuthThemeToggle from '../authorization-ui/AuthThemeToggle.vue'

const props = defineProps({
  perspective: {
    type: String,
    default: 'tpp' // 'tpp' | 'lfi'
  },
  headerColor: {
    type: String,
    default: ''
  },
  // Same contract as ConsentManagementConnections: `dark` renders the dark
  // variant; `themeToggle` shows the sun/moon button, which emits `update:dark`.
  dark: {
    type: Boolean,
    default: false
  },
  themeToggle: {
    type: Boolean,
    default: false
  }
})
// `open` fires when the customer taps the AlTareq Connections section.
const emit = defineEmits(['update:dark', 'open'])

const isLfi = computed(() => props.perspective === 'lfi')
const barTitle = computed(() => isLfi.value ? 'LFI' : 'TPP')

const accountRows = ['Personal details', 'Security & sign-in', 'Notifications', 'Language']
const supportRows = ['Help & FAQs', 'Contact us']
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap');

.cms-frame {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 0 30px;
  width: 372px;
  min-height: 720px;
  background: #f4f8fb;
  zoom: 0.85;
}

/* ── Top bar (mirrors ConsentManagementConnections) ─────────────────── */
.cms-bar {
  width: 372px;
  height: 56px;
  position: relative;
  flex-shrink: 0;
}

.cms-bar-bg {
  position: absolute;
  inset: 0;
  background: var(--cmi-header-color, #35bfd4);
}

.cms-lfi .cms-bar-bg {
  background: var(--cmi-header-color, #FD6436);
}

.cms-bar-arrow {
  position: absolute;
  left: 28px;
  top: 16px;
  z-index: 1;
}

.cms-bar-title {
  position: absolute;
  left: 50%;
  top: 12px;
  transform: translateX(-50%);
  width: 48px;
  height: 32px;
  font-family: 'Poppins';
  font-weight: 700;
  font-size: 26px;
  line-height: 124%;
  text-align: center;
  color: #f5f5fd;
  z-index: 1;
}

/* ── Body ───────────────────────────────────────────────────────────── */
.cms-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 316px;
  padding-top: 20px;
}

.cms-page-title {
  font-family: 'Poppins';
  font-weight: 500;
  font-size: 22px;
  line-height: 120%;
  letter-spacing: -0.01em;
  color: #0b1340;
}

.cms-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cms-group-label {
  padding: 0 4px;
  font-family: 'Poppins';
  font-weight: 500;
  font-size: 11px;
  line-height: 120%;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #616786;
}

.cms-card {
  display: flex;
  flex-direction: column;
  width: 316px;
  background: #ffffff;
  border-radius: 12px;
  padding: 4px 12px;
  box-sizing: border-box;
}

.cms-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 46px;
  border-bottom: 1px solid #e7e8ef;
}

.cms-row:last-child {
  border-bottom: 0;
}

.cms-row-text {
  font-family: 'Poppins';
  font-weight: 400;
  font-size: 13px;
  line-height: 140%;
  letter-spacing: -0.01em;
  color: #0b1340;
}

.cms-row-chevron {
  color: rgba(11, 19, 64, 0.3);
  flex-shrink: 0;
}

/* ── AlTareq Connections section ────────────────────────────────────── */
.cms-altareq {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 48px;
  padding: 4px 12px;
  border: 1px solid rgba(54, 191, 212, 0.55);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease, box-shadow 0.15s ease;
}

.cms-altareq:hover {
  background: rgba(54, 191, 212, 0.06);
}

.cms-altareq:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px #36bfd4;
}

.cms-altareq-title {
  font-family: 'Poppins';
  font-weight: 600;
  font-size: 13px;
  line-height: 140%;
  letter-spacing: -0.01em;
  color: #0b1340;
}

.cms-altareq-chevron {
  color: #36bfd4;
  flex-shrink: 0;
  transition: transform 0.15s ease;
}

.cms-altareq:hover .cms-altareq-chevron {
  transform: translateX(2px);
}

/* ── Dark theme (same palette as consent-management-dark.css) ───────── */
.cms-frame.cmi-dark {
  background: #0C0C0C;
  color: #FFFFFF;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.1);
}

.cmi-dark .cms-card {
  background: #1A1A1A;
}

.cmi-dark .cms-page-title,
.cmi-dark .cms-row-text,
.cmi-dark .cms-altareq-title {
  color: #FFFFFF;
}

.cmi-dark .cms-group-label {
  color: #B2B2B2;
}

.cmi-dark .cms-row {
  border-bottom-color: rgba(255, 255, 255, 0.12);
}

.cmi-dark .cms-row:last-child {
  border-bottom: 0;
}

.cmi-dark .cms-row-chevron {
  color: rgba(255, 255, 255, 0.3);
}

.cmi-dark .cms-altareq:hover {
  background: rgba(54, 191, 212, 0.08);
}
</style>
