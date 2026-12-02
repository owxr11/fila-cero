<template>
  <section class="space-y-4">
    <div>
      <p class="eyebrow">
        Operador
      </p>
      <h1 class="mt-3 text-3xl font-bold text-slate-950 sm:text-4xl">
        Panel de operador
      </h1>
    </div>

    <p v-if="error" role="alert" class="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {{ error }}
    </p>

    <p v-if="pending" class="text-slate-600">
      Cargando panel...
    </p>

    <p v-else-if="!services.length" class="rounded border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      No hay servicios disponibles por el momento.
    </p>

    <div v-else class="space-y-4">
      <!-- Módulo, estado y acciones -->
      <div class="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
        <p v-if="attentionError" role="alert" class="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {{ attentionError }}
        </p>

        <div class="flex flex-wrap items-end gap-4">
          <label class="block text-sm">
            <span class="font-medium text-slate-700">Módulo</span>
            <select
              v-model="selectedCounterId"
              class="focus-ring mt-1 min-h-12 w-full min-w-56 rounded border border-slate-300 bg-white px-3 py-2"
            >
              <option v-for="counter in counters" :key="counter.id" :value="counter.id">
                {{ counter.name }}{{ counter.open === false ? ' (en pausa)' : '' }}
              </option>
            </select>
          </label>

          <span
            :class="[
              'rounded px-3 py-2 text-sm font-semibold',
              isOpen ? 'bg-teal-100 text-teal-800' : 'bg-amber-100 text-amber-800'
            ]"
          >
            {{ isOpen ? 'Módulo abierto' : 'Módulo en pausa' }}
          </span>

          <button
            type="button"
            :class="[btn, 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50']"
            :disabled="!canToggle"
            @click="toggleOpen"
          >
            {{ isOpen ? 'Pausar módulo' : 'Abrir módulo' }}
          </button>
        </div>

        <p v-if="isOpen && currentTicket" class="text-xs text-slate-500">
          Termina o cancela el ticket activo para poder pausar el módulo.
        </p>

        <div class="grid gap-6 md:grid-cols-[14rem_1fr] md:items-center">
          <div>
            <p class="text-sm text-slate-500">
              Ticket del módulo
            </p>
            <p class="font-mono text-4xl font-bold text-teal-700">
              {{ currentTicket?.code ?? '—' }}
            </p>
            <p v-if="currentTicket" class="text-xs text-slate-500">
              {{ statusLabel[currentTicket.status] ?? currentTicket.status }}
              <span v-if="(currentTicket.recallCount ?? 0) > 0">
                · llamado {{ (currentTicket.recallCount ?? 0) + 1 }} veces
              </span>
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              type="button"
              :class="[btn, 'bg-teal-600 text-white hover:bg-teal-700']"
              :disabled="!canCallNext"
              @click="callNext"
            >
              Llamar siguiente
            </button>
            <button
              type="button"
              :class="[btn, 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50']"
              :disabled="!canRecall"
              @click="recallCurrent"
            >
              Volver a llamar
            </button>
            <button
              type="button"
              :class="[btn, 'bg-teal-800 text-white hover:bg-teal-900']"
              :disabled="!canStart"
              @click="startCurrent"
            >
              Iniciar
            </button>
            <button
              type="button"
              :class="[btn, 'bg-teal-800 text-white hover:bg-teal-900']"
              :disabled="!canFinish"
              @click="finishCurrent"
            >
              Finalizar
            </button>
            <button
              type="button"
              :class="[btn, 'border border-red-300 bg-white text-red-700 hover:bg-red-50']"
              :disabled="!canNoShow"
              @click="noShowCurrent"
            >
              No se presentó
            </button>
            <button
              type="button"
              :class="[btn, 'border border-red-300 bg-white text-red-700 hover:bg-red-50']"
              :disabled="!canCancel"
              @click="cancelCurrent"
            >
              Cancelar
            </button>
          </div>
        </div>

        <TicketTimeline
          v-if="currentTicket"
          :ticket-id="currentTicket.id"
          :refresh-key="`${currentTicket.status}-${currentTicket.recallCount ?? 0}`"
        />
      </div>

      <!-- Cola del servicio -->
      <label class="block text-sm">
        <span class="font-medium text-slate-700">Servicio (lista de espera)</span>
        <select
          v-model="selectedServiceId"
          class="focus-ring mt-1 min-h-12 w-full max-w-xs rounded border border-slate-300 bg-white px-3 py-2"
          @change="loadQueue"
        >
          <option v-for="service in services" :key="service.id" :value="service.id">
            {{ service.prefix }} · {{ service.name }}
          </option>
        </select>
      </label>

      <div class="grid gap-6 md:grid-cols-[14rem_1fr] lg:grid-cols-[18rem_1fr]">
        <div class="rounded-lg border border-slate-200 bg-white p-4 text-center">
          <p class="text-sm text-slate-500">
            Turno actual
          </p>
          <p class="mt-1 font-mono text-5xl font-bold text-teal-700">
            {{ queue?.current?.code ?? '—' }}
          </p>
          <p v-if="queue?.current" class="mt-2 text-xs text-slate-500">
            {{ queue.current.counterName ?? 'Módulo sin nombre' }}
          </p>
        </div>

        <div class="rounded-lg border border-slate-200 bg-white">
          <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 class="text-lg font-semibold text-slate-950">
              Lista de espera
            </h2>
            <span class="text-sm text-slate-500">{{ queue?.waiting.length ?? 0 }} en espera</span>
          </div>

          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-slate-600">
              <tr>
                <th class="px-4 py-2 font-medium">Número</th>
                <th class="px-4 py-2 font-medium">Código</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!queue?.waiting.length">
                <td colspan="2" class="px-4 py-6 text-center text-slate-500">
                  Nadie en espera.
                </td>
              </tr>
              <template v-else>
                <tr v-for="item in queue.waiting" :key="item.id" class="border-t border-slate-100">
                  <td class="px-4 py-2 text-slate-600">{{ item.number }}</td>
                  <td class="px-4 py-2 font-mono font-semibold text-slate-900">{{ item.code }}</td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Mis atenciones de hoy -->
      <div class="rounded-lg border border-slate-200 bg-white">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 class="text-lg font-semibold text-slate-950">
            Mis atenciones de hoy
          </h2>
          <p class="text-sm text-slate-500">
            {{ mine?.attended ?? 0 }} atendidos · promedio {{ formatMinutes(mine?.averageAttentionMinutes ?? null) }}
          </p>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-slate-600">
              <tr>
                <th class="px-4 py-2 font-medium">Turno</th>
                <th class="px-4 py-2 font-medium">Servicio</th>
                <th class="px-4 py-2 font-medium">Módulo</th>
                <th class="px-4 py-2 font-medium">Terminó</th>
                <th class="px-4 py-2 text-right font-medium">Atención</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!mine?.tickets.length">
                <td colspan="5" class="px-4 py-6 text-center text-slate-500">
                  Todavía no has terminado ningún ticket hoy.
                </td>
              </tr>
              <template v-else>
                <tr v-for="item in mine.tickets" :key="item.id" class="border-t border-slate-100">
                  <td class="px-4 py-2 font-mono font-semibold text-slate-900">{{ item.code }}</td>
                  <td class="px-4 py-2">{{ item.serviceName ?? '—' }}</td>
                  <td class="px-4 py-2">{{ counterName(item.counterId) }}</td>
                  <td class="px-4 py-2 text-slate-600">{{ formatClock(item.finishedAt) }}</td>
                  <td class="px-4 py-2 text-right">{{ formatMinutes(item.attentionMinutes) }}</td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <p class="text-xs text-slate-400">
        Se refresca cada 5 segundos<span v-if="lastUpdate"> · última actualización {{ formatClock(lastUpdate.toISOString(), true) }}</span>.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Counter, MyAttentions, QueueView, Service, Ticket } from '~/types/api'
import { ApiError } from '~/composables/useApi'

definePageMeta({
  middleware: 'operator'
})

const { request } = useApi()

const REFRESH_MS = 5_000
const MESSAGE_MS = 10_000

type AttentionTicket = Pick<Ticket, 'id' | 'code' | 'number' | 'serviceId' | 'status' | 'counterId' | 'recallCount'>

// Clases comunes de los botones (grandes, para usarlos bien en tablet)
const btn = 'focus-ring min-h-12 touch-manipulation rounded-lg px-3 py-2 font-semibold shadow-xs disabled:cursor-not-allowed disabled:border-slate-200! disabled:bg-slate-100! disabled:text-slate-400! disabled:shadow-none'

const statusLabel: Record<string, string> = {
  CALLED: 'Llamado',
  IN_SERVICE: 'En atención'
}

// Mensajes claros para los 409 que pueden aparecer cuando dos operadores trabajan a la vez
const ERROR_MESSAGES: Record<string, string> = {
  COUNTER_BUSY: 'Este módulo ya tiene un ticket activo. Se actualizó la pantalla.',
  COUNTER_PAUSED: 'El módulo está en pausa. Ábrelo para llamar tickets.',
  COUNTER_INACTIVE: 'El administrador desactivó este módulo.',
  NO_WAITING_TICKETS: 'No hay nadie en espera para este módulo.',
  INVALID_TRANSITION: 'Otro operador ya cambió este ticket. Se actualizó la pantalla.',
  TICKET_NOT_CALLED: 'Solo se puede volver a llamar un ticket que está en estado Llamado.',
  NO_SHOW_REQUIRES_CALLED: 'Solo se puede marcar "No se presentó" en un ticket llamado.'
}

function describeError(e: unknown, fallback: string): string {
  if (e instanceof ApiError && e.code) {
    const known = ERROR_MESSAGES[e.code]
    if (known) {
      return known
    }
  }
  return e instanceof Error ? e.message : fallback
}

// --- Estado ---
const services = ref<Service[]>([])
const counters = ref<Counter[]>([])
const selectedServiceId = ref('')
const selectedCounterId = ref('')
const queue = ref<QueueView | null>(null)
const currentTicket = ref<AttentionTicket | null>(null)
const mine = ref<MyAttentions | null>(null)
const pending = ref(true)
const acting = ref(false)
const error = ref('')
const attentionError = ref('')
const lastUpdate = ref<Date | null>(null)

let timer: ReturnType<typeof setInterval> | undefined
let messageTimer: ReturnType<typeof setTimeout> | undefined

watch(attentionError, (message) => {
  clearTimeout(messageTimer)

  if (message) {
    messageTimer = setTimeout(() => {
      attentionError.value = ''
    }, MESSAGE_MS)
  }
})

// --- Derivados: cada botón se habilita según el estado ---
const selectedCounter = computed(() => counters.value.find((counter) => counter.id === selectedCounterId.value) ?? null)
const isOpen = computed(() => selectedCounter.value?.open !== false)

const canCallNext = computed(() => Boolean(selectedCounterId.value) && isOpen.value && !currentTicket.value && !acting.value)
const canRecall = computed(() => currentTicket.value?.status === 'CALLED' && !acting.value)
const canStart = computed(() => currentTicket.value?.status === 'CALLED' && !acting.value)
const canFinish = computed(() => currentTicket.value?.status === 'IN_SERVICE' && !acting.value)
const canNoShow = computed(() => currentTicket.value?.status === 'CALLED' && !acting.value)
const canCancel = computed(() => currentTicket.value?.status === 'CALLED' && !acting.value)
// Pausar solo si no hay ticket activo; abrir siempre se puede
const canToggle = computed(() => Boolean(selectedCounterId.value) && !acting.value && (!isOpen.value || !currentTicket.value))

// --- Lecturas ---
async function loadQueue() {
  if (!selectedServiceId.value) {
    return
  }

  try {
    queue.value = await request<QueueView>('/queue', { query: { serviceId: selectedServiceId.value } })
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo consultar la cola.'
  }
}

async function loadCounters() {
  try {
    counters.value = await request<Counter[]>('/counters', { auth: true, query: { active: 'true' } })

  if (!counters.value.some((counter) => counter.id === selectedCounterId.value)) {
      const firstCounter = counters.value[0]
      selectedCounterId.value = firstCounter ? firstCounter.id : ''
    }
  } catch {
    // Se reintenta en el siguiente ciclo
  }
}

// Ticket que el módulo seleccionado está atendiendo (null si está libre)
async function loadCurrentTicket() {
  if (!selectedCounterId.value) {
    currentTicket.value = null
    return
  }

  try {
    currentTicket.value = await request<AttentionTicket | null>(
      `/attention/${'counter'}/${selectedCounterId.value}`,
      { auth: true }
    )
  } catch (e) {
    attentionError.value = describeError(e, 'No se pudo consultar el módulo.')
  }
}

async function loadMine() {
  try {
    mine.value = await request<MyAttentions>('/attention/mine', { auth: true })
  } catch {
    // La tabla de atenciones no bloquea el resto del panel
  }
}

// Refresco automático: se salta mientras hay una acción en curso para no pisarla
async function refresh() {
  if (acting.value) {
    return
  }

  await Promise.all([loadQueue(), loadCurrentTicket(), loadCounters()])
  lastUpdate.value = new Date()
}

// --- Acciones ---
// Ejecuta la acción y, pase lo que pase (también con un 409), recarga todo desde la API
async function runAction(path: string, body: Record<string, unknown> = {}, method: 'POST' | 'PATCH' = 'POST') {
  acting.value = true
  attentionError.value = ''

  try {
    await request(path, { method, body, auth: true })
  } catch (e) {
    attentionError.value = describeError(e, 'No se pudo completar la acción.')
  } finally {
    await Promise.all([loadCurrentTicket(), loadQueue(), loadCounters(), loadMine()])
    lastUpdate.value = new Date()
    acting.value = false
  }
}

const counterBody = () => ({ counterId: selectedCounterId.value })

function callNext() {
  return runAction('/attention/call-next', counterBody())
}

function recallCurrent() {
  if (!currentTicket.value) {
    return
  }
  return runAction(`/attention/${currentTicket.value.id}/recall`, counterBody())
}

function startCurrent() {
  if (!currentTicket.value) {
    return
  }
  return runAction(`/attention/${currentTicket.value.id}/start`, counterBody())
}

function finishCurrent() {
  if (!currentTicket.value) {
    return
  }
  return runAction(`/attention/${currentTicket.value.id}/finish`, counterBody())
}

function noShowCurrent() {
  if (!currentTicket.value || !window.confirm('¿Marcar este ticket como "No se presentó"?')) {
    return
  }
  return runAction(`/attention/${currentTicket.value.id}/cancel`, { ...counterBody(), reason: 'NO_SHOW' })
}

function cancelCurrent() {
  if (!currentTicket.value || !window.confirm('¿Cancelar este ticket?')) {
    return
  }
  return runAction(`/attention/${currentTicket.value.id}/cancel`, counterBody())
}

function toggleOpen() {
  if (!selectedCounterId.value) {
    return
  }
  return runAction(`/attention/counter/${selectedCounterId.value}`, { open: !isOpen.value }, 'PATCH')
}

// --- Formato ---
function counterName(counterId: string | null) {
  return counters.value.find((counter) => counter.id === counterId)?.name ?? '—'
}

function formatMinutes(minutes: number | null) {
  return minutes === null ? '—' : `${minutes} min`
}

function formatClock(value: string | null, withSeconds = false) {
  if (!value) {
    return '—'
  }

  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {})
  }).format(new Date(value))
}

// Al cambiar de módulo se consulta su ticket de inmediato
watch(selectedCounterId, () => {
  currentTicket.value = null
  loadCurrentTicket()
})

// --- Ciclo de vida: una sola carga inicial y un solo temporizador ---
onMounted(async () => {
  try {
    const [serviceList, counterList] = await Promise.all([
      request<Service[]>('/services', { query: { active: 'true' } }),
      request<Counter[]>('/counters', { auth: true, query: { active: 'true' } })
    ])
    services.value = serviceList
    counters.value = counterList
  } catch (e) {
    error.value = describeError(e, 'No se pudo cargar el panel.')
    pending.value = false
    return
  }
const firstService = services.value[0]
  const firstCounter = counters.value[0]
  selectedServiceId.value = firstService ? firstService.id : ''
  selectedCounterId.value = firstCounter ? firstCounter.id : ''

  await Promise.all([loadQueue(), loadCurrentTicket(), loadMine()])
  lastUpdate.value = new Date()
  pending.value = false

  timer = setInterval(refresh, REFRESH_MS)
})

onBeforeUnmount(() => {
  clearTimeout(messageTimer)

  if (timer !== undefined) {
    clearInterval(timer)
  }
})
</script>
