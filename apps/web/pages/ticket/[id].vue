<template>
  <section class="mx-auto max-w-md space-y-6">
    <div class="flex items-center justify-between gap-3">
      <NuxtLink to="/" class="inline-flex items-center gap-1.5 rounded-lg py-1 text-sm font-medium text-slate-500 hover:text-slate-900">
        <svg class="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l3.22 3.22a.75.75 0 1 1-1.06 1.06l-4.5-4.5a.75.75 0 0 1 0-1.06l4.5-4.5a.75.75 0 0 1 1.06 1.06L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd" />
        </svg>
        Inicio
      </NuxtLink>
      <span class="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-xs font-medium text-slate-600">
        <span class="relative flex size-2" aria-hidden="true">
          <span class="absolute inline-flex size-full animate-ping rounded-full bg-teal-400 opacity-60" />
          <span class="relative inline-flex size-2 rounded-full bg-teal-500" />
        </span>
        Mi turno en vivo
      </span>
    </div>

    <h1 class="sr-only">
      Estado de tu turno
    </h1>

    <p v-if="error" role="alert" class="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {{ error }}
    </p>

    <div v-if="pending" class="space-y-3" aria-busy="true" aria-label="Cargando tu turno">
      <div class="skeleton h-56 rounded-3xl" />
      <div class="skeleton h-28 rounded-3xl" />
    </div>

    <div v-else-if="ticket" class="ticket-shadow animate-rise">
    <div class="ticket-stub relative rounded-3xl px-6 pb-7 text-center sm:px-8" style="--notch-y: 13rem">
      <div class="flex h-[13rem] flex-col items-center justify-center">
      <p class="text-sm font-medium text-slate-500">

        {{ ticket.serviceName || 'Servicio' }}
      </p>

      <p class="mt-1 font-mono text-7xl font-bold tracking-tight text-slate-950 sm:text-8xl">
        {{ ticket.code }}
      </p>

      <p class="mt-4">
        <span :class="statusClass(ticket.status)">
          {{ statusLabel[ticket.status] }}
        </span>
      </p>
      </div>
      <div class="perforation absolute inset-x-6 top-[13rem]" aria-hidden="true" />

      <!-- Turno en espera (WAITING) -->
      <div v-if="ticket.status === 'WAITING'" class="pt-8">
        <p class="text-sm text-slate-500">
          Personas delante de ti
        </p>
        <p class="mt-1 text-6xl font-bold text-teal-700">
          {{ ticket.ahead }}
        </p>
        <p v-if="ticket.ahead === 0" class="mt-2 text-sm font-semibold text-teal-800">
          Eres el siguiente
        </p>

        <div
          v-if="showNearAlert"
          role="status"
          aria-live="polite"
          class="mt-4 rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-left"
        >
          <p class="text-base font-bold text-amber-950">
            {{ nearAlertTitle }}
          </p>
          <p class="mt-1 text-sm text-amber-900">
            Ve acercándote al módulo y mantén esta pantalla abierta.
          </p>
        </div>

        <!-- código nuevo -->
        <div v-if="ticket.estimate" class="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Tiempo estimado de espera
          </p>
          <p class="mt-1 text-2xl font-bold text-slate-900">
            {{ estimateText }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            {{ estimateNote }}
          </p>

          <button
            type="button"
            class="focus-ring mt-3 min-h-11 w-full rounded-lg border border-teal-300 bg-white px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
            :aria-expanded="showHowItWorks"
            aria-controls="how-it-works"
            @click="showHowItWorks = !showHowItWorks"
          >
            {{ showHowItWorks ? 'Ocultar explicación' : '¿Cómo se calcula?' }}
          </button>

          <div
            v-if="showHowItWorks"
            id="how-it-works"
            class="mt-3 space-y-3 rounded-lg bg-white p-4 text-left text-sm text-slate-700"
          >
            <p class="font-semibold text-slate-900">
              Así calculamos tu espera
            </p>
            <ol class="list-decimal space-y-1 pl-5">
              <li>Miramos cuánto tardaron las últimas atenciones de este servicio. Solo usamos las de las últimas 2 horas, hasta un máximo de 20.</li>
              <li>Ignoramos las atenciones raras: las de menos de 30 segundos y las de más de 1 hora.</li>
              <li>Sacamos el promedio y lo multiplicamos por las personas que están delante de ti.</li>
              <li>Lo dividimos entre los módulos que están abiertos. Los módulos en pausa no cuentan.</li>
              <li>Como cada persona tarda distinto, te damos un rango y no un número exacto.</li>
            </ol>
            <p>
              Si todavía no hay atenciones recientes, usamos 5 minutos por persona y el rango es más amplio.
            </p>

            <p class="font-semibold text-slate-900">
              Con tus datos de ahora
            </p>
            <ul class="list-disc space-y-1 pl-5">
              <li>Personas delante de ti: {{ ticket.ahead }}</li>
              <li>Atenciones recientes usadas: {{ ticket.estimate.ticketsSampled }}</li>
              <li>Módulos abiertos: {{ ticket.estimate.openCounters }}</li>
            </ul>

            <p class="font-semibold text-slate-900">
              Lo que suponemos
            </p>
            <ul class="list-disc space-y-1 pl-5">
              <li>Los turnos se llaman en orden.</li>
              <li>Los módulos abiertos atienden a un ritmo parecido al de las últimas atenciones.</li>
              <li>Nadie pasa antes que tú con prioridad.</li>
              <li>Ningún módulo se pausa ni se cierra mientras esperas.</li>
            </ul>

            <p class="text-xs text-slate-500">
              Es una aproximación, no una promesa.
            </p>
          </div>
        </div>

        <!-- Tiempo de espera estimado aproximado -->
        <div v-if="!ticket.estimate" class="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Tiempo estimado de espera
          </p>
          <p class="mt-1 text-2xl font-bold text-slate-900">
            ≈ {{ ticket.estimatedMinutes ?? 0 }} min <span class="text-sm font-normal text-slate-500">(aproximado)</span>
          </p>
          <p class="mt-1 text-xs text-slate-400">
            {{ ticket.isDefault ? 'Estimación estándar (5 min/persona)' : `Basado en los últimos ${ticket.ticketsSampled} turnos atendidos` }}
          </p>
        </div>
      </div>

      <!-- Aviso grande cuando lo llaman (CALLED) -->
      <div
        v-else-if="ticket.status === 'CALLED'"
        class="mt-6 rounded-2xl border-2 border-teal-500 bg-teal-50 p-6 text-center shadow-md animate-pulse"
      >
        <div class="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-teal-600 text-white shadow">
          <svg class="size-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        </div>
        <p class="text-3xl font-extrabold tracking-tight text-teal-950">
          ¡Es tu turno!
        </p>
        <p class="mt-2 text-xl font-bold text-teal-800">
          Pasa al {{ moduleDestinationText }}
        </p>
      </div>

      <!-- Turno en atención (IN_SERVICE) -->
      <div
        v-else-if="ticket.status === 'IN_SERVICE'"
        class="mt-6 rounded-xl border border-sky-300 bg-sky-50 p-5 text-center"
      >
        <p class="text-xl font-bold text-sky-950">
          En atención
        </p>
        <p class="mt-1 text-base font-medium text-sky-800">
          Atendiéndote en {{ moduleDestinationText }}
        </p>
      </div>

      <div v-if="ticket.status === 'WAITING'" class="mt-6">
        <template v-if="confirmingCancel">
          <p class="text-sm font-medium text-slate-700">
            ¿Seguro que quieres cancelar el turno {{ ticket.code }}? Perderás tu lugar en la fila.
          </p>
          <div class="mt-3 flex justify-center gap-2">
            <button
              type="button"
              class="focus-ring rounded bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="cancelling"
              @click="cancelTicket"
            >
              {{ cancelling ? 'Cancelando...' : 'Sí, cancelar' }}
            </button>
            <button
              type="button"
              class="focus-ring rounded px-4 py-2 font-medium text-slate-700 hover:bg-slate-100"
              :disabled="cancelling"
              @click="confirmingCancel = false"
            >
              No, conservarlo
            </button>
          </div>
        </template>
        <button
          v-else
          type="button"
          class="focus-ring rounded border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
          @click="confirmingCancel = true"
        >
          Cancelar mi turno
        </button>
        <p v-if="cancelError" role="alert" class="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {{ cancelError }}
        </p>
      </div>

      <div v-else-if="ticket.status === 'CANCELLED'" class="mt-6 space-y-3">
        <p class="text-sm text-slate-600">
          Este turno ya no está activo.
        </p>
        <NuxtLink
          to="/"
          class="focus-ring inline-block rounded bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Sacar otro turno
        </NuxtLink>
      </div>

      <p class="mt-7 text-xs text-slate-400">

        Se actualiza cada 5 segundos

      </p>

    </div>

    </div>

  </section>
</template>

<script setup lang="ts">
import type { TicketStatus, TicketStatusView } from '~/types/api'

const route = useRoute()
const ticketId = computed(() => String(route.params.id))

const { request } = useApi()

// Actualización cada 5 segundos para el visitante
const REFRESH_MS = 5_000

const ticketsStore = useTicketsStore()

const ticket = ref<TicketStatusView | null>(null)
const confirmingCancel = ref(false)
const cancelling = ref(false)
const cancelError = ref('')
const pending = ref(true)
const error = ref('')
let timer: ReturnType<typeof setInterval> | undefined

const statusLabel: Record<TicketStatus, string> = {
  WAITING: 'En espera',
  CALLED: 'Te están llamando',
  IN_SERVICE: 'En atención',
  DONE: 'Finalizado',
  CANCELLED: 'Cancelado'
}

const statusClasses: Record<TicketStatus, string> = {
  WAITING: 'bg-amber-100 text-amber-800',
  CALLED: 'bg-teal-100 text-teal-800',
  IN_SERVICE: 'bg-sky-100 text-sky-800',
  DONE: 'bg-slate-100 text-slate-600',
  CANCELLED: 'bg-red-100 text-red-800'
}

const moduleDestinationText = computed(() => {
  const name = ticket.value?.counterName
  const id = ticket.value?.counterId
  if (name) {
    return name.startsWith('Módulo') ? name : `Módulo ${name}`
  }
  if (id) {
    return id.startsWith('Módulo') ? id : `Módulo ${id}`
  }
  return 'Módulo 2'
})

function statusClass(status: TicketStatus) {
  return `rounded-full px-4 py-1 text-sm font-semibold ${statusClasses[status]}`
}

async function loadTicket() {
  try {
    ticket.value = await request<TicketStatusView>(`/queue/tickets/${ticketId.value}`)
    error.value = ''

    // Un turno terminado ya no cambia: se deja de refrescar
    if (ticket.value.status === 'DONE' || ticket.value.status === 'CANCELLED') {
      stopRefresh()
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo consultar tu turno.'
  } finally {
    pending.value = false
  }
}

async function cancelTicket() {
  cancelling.value = true
  cancelError.value = ''

  try {
    await ticketsStore.cancelTicket(ticketId.value)
    confirmingCancel.value = false
    await loadTicket()
  } catch (e) {
    cancelError.value = e instanceof Error ? e.message : 'No se pudo cancelar tu turno.'
    await loadTicket()
  } finally {
    cancelling.value = false
  }
}

function stopRefresh() {
  if (timer !== undefined) {
    clearInterval(timer)
    timer = undefined
  }
}

onMounted(async () => {
  await loadTicket()
  timer = setInterval(loadTicket, REFRESH_MS)
})

onBeforeUnmount(stopRefresh)


const showHowItWorks = ref(false)

// Aviso cuando faltan 2 personas. También se muestra con 1 persona por si entre dos consultas (5 s) se saltó el 2
const NEAR_ALERT_AHEAD = 2

const showNearAlert = computed(() => {
  const current = ticket.value
  return current?.status === 'WAITING' && current.ahead > 0 && current.ahead <= NEAR_ALERT_AHEAD
})

const nearAlertTitle = computed(() => {
  const ahead = ticket.value?.ahead ?? 0
  return ahead === 1 ? '¡Ya casi! Falta 1 persona antes de ti' : `¡Ya casi! Faltan ${ahead} personas antes de ti`
})

// "entre 10 y 15 minutos (aproximado)" -> "Entre 10 y 15 minutos (aproximado)"
const estimateText = computed(() => {
  const text = ticket.value?.estimate?.rangeText ?? ''
  return text.charAt(0).toUpperCase() + text.slice(1)
})

const estimateNote = computed(() => {
  const estimate = ticket.value?.estimate
  if (!estimate) {
    return ''
  }
  if (estimate.status === 'NO_OPEN_COUNTERS') {
    return 'Cuando abra un módulo se calculará tu espera'
  }
  if (estimate.status === 'NO_WAIT') {
    return 'No hay personas delante de ti'
  }
  return estimate.isDefault
    ? 'Todavía no hay atenciones recientes: usamos 5 min por persona'
    : `Basado en las últimas ${estimate.ticketsSampled} atenciones de este servicio`
})

// Una sola vibración al entrar en la zona de aviso (solo en celulares que lo permiten)
watch(showNearAlert, (visible) => {
  if (visible && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate([200, 100, 200])
  }
})
</script>
