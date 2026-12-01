<template>
  <div class="rounded border border-slate-200 bg-slate-50 p-3">
    <p class="text-sm font-semibold text-slate-700">
      Bitácora del ticket {{ timeline?.code ?? '' }}
    </p>

    <p v-if="error" role="alert" class="mt-2 text-sm text-red-700">
      {{ error }}
    </p>

    <p v-else-if="loading && !timeline" class="mt-2 text-sm text-slate-500">
      Cargando bitácora…
    </p>

    <p v-else-if="!timeline?.events.length" class="mt-2 text-sm text-slate-500">
      Este ticket no tiene eventos registrados.
    </p>

    <ol v-else class="mt-2 space-y-2">
      <li v-for="event in timeline.events" :key="event.id">
        <p class="text-sm font-medium text-slate-900">
          <span class="mr-2 inline-block size-2 rounded-full bg-teal-600" />
          {{ TYPE_LABELS[event.type] ?? event.type }}
          <span class="font-normal text-slate-500">· {{ formatTime(event.at) }}</span>
        </p>
        <p v-if="detail(event)" class="ml-4 text-xs text-slate-500">
          {{ detail(event) }}
        </p>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import type { TicketEvent, TicketTimeline } from '~/types/api'

const props = defineProps<{
  ticketId: string
  // Cuando cambia, la bitácora se vuelve a cargar (por ejemplo, el estado del ticket)
  refreshKey?: string
}>()

const { request } = useApi()

const timeline = ref<TicketTimeline | null>(null)
const error = ref('')
const loading = ref(false)

const TYPE_LABELS: Record<string, string> = {
  CREATED: 'Creado',
  CALLED: 'Llamado',
  RECALLED: 'Vuelto a llamar',
  STARTED: 'Atención iniciada',
  FINISHED: 'Atención terminada',
  CANCELLED: 'Cancelado'
}

const REASON_LABELS: Record<string, string> = {
  NO_SHOW: 'No se presentó',
  VISITOR_CANCELLED: 'Cancelado por el visitante'
}

function detail(event: TicketEvent) {
  return [
    event.counterName,
    event.operatorName,
    event.reason ? (REASON_LABELS[event.reason] ?? event.reason) : null
  ].filter(Boolean).join(' · ')
}

function formatTime(value: string | null) {
  if (!value) {
    return '—'
  }

  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date(value))
}

async function load() {
  loading.value = true

  try {
    timeline.value = await request<TicketTimeline>(`/attention/${props.ticketId}/events`, { auth: true })
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo cargar la bitácora.'
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.ticketId, props.refreshKey] as const,
  ([newId], oldValue) => {
    if (newId !== oldValue?.[0]) {
      timeline.value = null
    }
    load()
  },
  { immediate: true }
)
</script>
