<template>
  <section class="space-y-6">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p class="font-semibold text-teal-700">
          Tablero público
        </p>
        <h1 class="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
          Turnos y atención en sala
        </h1>
      </div>
      <div v-if="lastUpdated" class="flex items-center gap-2 self-start rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 border border-emerald-200">
        <span class="relative flex size-2">
          <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
          <span class="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
        </span>
        <span>En vivo · {{ lastUpdated }}</span>
      </div>
    </div>

    <div class="flex justify-end">
      <button
        type="button"
        class="focus-ring rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
        @click="enterTvMode"
      >
        Pantalla completa (modo TV)
      </button>
    </div>

    <p v-if="error" role="alert" class="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {{ error }}
    </p>

    <p v-if="pending" class="text-slate-600">
      Cargando tablero...
    </p>

    <p v-else-if="!services.length" class="rounded border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      No hay servicios disponibles por el momento.
    </p>

    <div v-else class="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      <article
        v-for="service in services"
        :key="service.id"
        class="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
      >
        <!-- Encabezado del servicio -->
        <header class="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/75 px-5 py-4">
          <div>
            <h2 class="text-lg font-bold text-slate-900">
              {{ service.name }}
            </h2>
            <p class="text-xs text-slate-500">
              {{ queueOf(service.id)?.waiting.length ?? 0 }} en espera
            </p>
          </div>
          <span class="grid size-10 place-items-center rounded-xl bg-teal-800 font-mono text-lg font-black text-white shadow-sm">
            {{ service.prefix }}
          </span>
        </header>

        <!-- Turno actual en atención -->
        <div class="px-5 py-6 text-center">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Turno actual
          </p>
          <p class="mt-2 font-mono text-6xl font-black tracking-tight text-teal-700">
            {{ queueOf(service.id)?.current?.code ?? '—' }}
          </p>
          <p
            v-if="queueOf(service.id)?.current"
            class="mt-2 inline-block rounded-md bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-900"
          >
            {{ queueOf(service.id)?.current?.counterName || (queueOf(service.id)?.current?.counterId ? `Módulo ${queueOf(service.id)?.current?.counterId}` : 'En atención') }}
          </p>
          <p v-else class="mt-2 text-xs text-slate-400">
            Sin llamadas activas
          </p>
        </div>

        <!-- Siguientes turnos en espera -->
        <div class="border-t border-slate-100 bg-slate-50/50 p-5">
          <div class="flex items-center justify-between">
             <p class="text-xs font-bold uppercase tracking-wider text-slate-600">
              Siguientes en fila
            </p>
            <span
              v-if="queueOf(service.id)?.waiting.length && queueOf(service.id)?.estimate"
              class="text-xs font-medium text-slate-500"
            >
              {{ estimateLabel(service.id) }}
            </span>
            <span
              v-if="queueOf(service.id)?.waiting.length && !queueOf(service.id)?.estimate"
              class="text-xs font-medium text-slate-500"
            >
              ≈ {{ queueOf(service.id)?.estimatedMinutes ?? 0 }} min espera
            </span>
          </div>

          <div v-if="!queueOf(service.id)?.waiting.length" class="mt-3 text-sm text-slate-400">
            Nadie en espera actualmente.
          </div>

          <div v-else class="mt-3 space-y-3">
            <!-- Primer siguiente turno destacado -->
            <div class="flex items-center justify-between rounded-lg bg-teal-50/80 px-3 py-2 border border-teal-100">
              <span class="text-xs font-semibold text-teal-900">Siguiente a pasar:</span>
              <span class="font-mono text-base font-black text-teal-800">
                {{ queueOf(service.id)?.waiting[0]?.code }}
              </span>
            </div>

            <!-- Resto de los que siguen -->
            <div v-if="(queueOf(service.id)?.waiting.length ?? 0) > 1">
              <p class="mb-1 text-xs text-slate-400">Próximos turnos:</p>
              <ul class="flex flex-wrap gap-1.5">
                <li
                  v-for="item in queueOf(service.id)?.waiting.slice(1, 7)"
                  :key="item.id"
                  class="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-700"
                >
                  {{ item.code }}
                </li>
                <li
                  v-if="(queueOf(service.id)?.waiting.length ?? 0) > 7"
                  class="grid place-items-center rounded-md bg-slate-200 px-2 py-1 text-xs font-semibold text-slate-600"
                >
                  +{{ (queueOf(service.id)?.waiting.length ?? 0) - 7 }} más
                </li>
              </ul>
            </div>
          </div>
        </div>
      </article>
    </div>

    <footer class="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-400">
      <p>Actualización automática cada 5 segundos</p>
      <p v-if="lastUpdated">Último refresco: {{ lastUpdated }}</p>
    </footer>

    <Teleport to="body">
      <div
        v-if="tvMode"
        class="fixed inset-0 z-50 flex flex-col gap-6 overflow-auto bg-slate-950 p-6 text-white sm:p-10"
        role="region"
        aria-label="Tablero en pantalla completa"
      >
        <header class="flex items-center justify-between gap-4">
          <p class="text-2xl font-bold tracking-wide text-teal-300 sm:text-4xl">
            FilaCero · Turnos
          </p>
          <div class="flex items-center gap-3 text-base">
            <span v-if="lastUpdated" class="hidden text-slate-400 sm:inline">En vivo · {{ lastUpdated }}</span>
            <button
              type="button"
              class="focus-ring rounded-lg bg-slate-800 px-4 py-2 font-semibold hover:bg-slate-700"
              :aria-pressed="soundOn"
              @click="soundOn = !soundOn"
            >
              {{ soundOn ? 'Sonido activado' : 'Sonido apagado' }}
            </button>
            <button
              type="button"
              class="focus-ring rounded-lg bg-slate-800 px-4 py-2 font-semibold hover:bg-slate-700"
              @click="exitTvMode"
            >
              Salir
            </button>
          </div>
        </header>

        <!-- Último turno llamado (parpadea unos segundos cuando llaman a alguien) -->
        <div
          class="flex flex-1 flex-col items-center justify-center rounded-3xl border-4 px-6 py-8 text-center"
          :class="callFlash ? 'animate-pulse border-amber-300 bg-amber-400 text-slate-950' : 'border-teal-500 bg-teal-900/40'"
          role="status"
          aria-live="assertive"
        >
          <p class="text-2xl font-semibold uppercase tracking-widest sm:text-4xl">
            Último turno llamado
          </p>
          <template v-if="lastCall">
            <p class="font-mono font-black leading-none" style="font-size: clamp(6rem, 22vw, 20rem)">
              {{ lastCall.code }}
            </p>
            <p class="mt-4 text-4xl font-bold sm:text-6xl">
              {{ lastCall.counterName }}
            </p>
            <p class="mt-2 text-xl opacity-80 sm:text-3xl">
              {{ lastCall.serviceName }}
            </p>
          </template>
          <p v-else class="mt-6 text-3xl opacity-70 sm:text-5xl">
            Aún no hay llamadas
          </p>
        </div>

        <!-- Turno actual y siguiente de cada servicio -->
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <article v-for="service in services" :key="service.id" class="rounded-2xl bg-slate-900 p-5 text-center">
            <p class="text-xl font-bold text-slate-300 sm:text-2xl">
              {{ service.name }}
            </p>
            <p class="mt-2 font-mono text-6xl font-black text-teal-300 sm:text-7xl">
              {{ queueOf(service.id)?.current?.code ?? '—' }}
            </p>
            <p class="mt-1 text-lg text-slate-400">
              {{ queueOf(service.id)?.current?.counterName ?? 'Sin llamadas' }}
            </p>
            <p class="mt-3 text-xl text-slate-300">
              Siguiente: <span class="font-mono font-bold text-white">{{ queueOf(service.id)?.waiting[0]?.code ?? '—' }}</span>
            </p>
            <p class="text-base text-slate-400">
              {{ queueOf(service.id)?.waiting.length ?? 0 }} en espera
              <span v-if="queueOf(service.id)?.waiting.length && queueOf(service.id)?.estimate"> · {{ estimateLabel(service.id) }}</span>
            </p>
          </article>
        </div>
      </div>
    </Teleport>

  </section>
</template>

<script setup lang="ts">
import type { QueueView, Service } from '~/types/api'

const { request } = useApi()

// Se refresca solo cada 5 segundos
const REFRESH_MS = 5_000

const services = ref<Service[]>([])
const queues = ref<Record<string, QueueView>>({})
const pending = ref(true)
const error = ref('')
const lastUpdated = ref('')
let timer: ReturnType<typeof setInterval> | undefined

function queueOf(serviceId: string): QueueView | undefined {
  return queues.value[serviceId]
}

async function loadQueues() {
  try {
    const entries = await Promise.all(
      services.value.map(async (service) => {
        const queue = await request<QueueView>('/queue', { query: { serviceId: service.id } })
        return [service.id, queue] as const
      })
    )

    queues.value = Object.fromEntries(entries)
    lastUpdated.value = new Date().toLocaleTimeString('es-MX')
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo actualizar el tablero.'
  }
}

onMounted(async () => {
  try {
    services.value = await request<Service[]>('/services', {
      query: { active: 'true' }
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudieron cargar los servicios.'
    pending.value = false
    return
  }

  await loadQueues()
  pending.value = false
  timer = setInterval(loadQueues, REFRESH_MS)
})

onBeforeUnmount(() => {
  if (timer !== undefined) {
    clearInterval(timer)
  }
})

// código nuevo
type CalledCurrent = NonNullable<QueueView['current']> & {
  calledAt?: string | null
  recalledAt?: string | null
}

interface LastCall {
  code: string
  counterName: string
  serviceName: string
  notifiedAt: number
}

// Cuánto parpadea el último turno llamado (milisegundos)
const FLASH_MS = 10_000

const tvMode = ref(false)
const soundOn = ref(true)
const callFlash = ref(false)
const lastCall = ref<LastCall | null>(null)

const seenCalls = new Set<string>()
let baselineReady = false
let flashTimer: ReturnType<typeof setTimeout> | undefined
let audioContext: AudioContext | undefined
let wakeLock: WakeLockSentinel | null = null

function estimateLabel(serviceId: string): string {
  const estimate = queueOf(serviceId)?.estimate

  if (!estimate) {
    return ''
  }

  return estimate.status === 'OK' ? `Espera: ${estimate.rangeText}` : estimate.rangeText
}

// Momento en que se llamó (o se volvió a llamar) al turno
function notifiedAtOf(current: CalledCurrent): number {
  return Math.max(
    current.calledAt ? new Date(current.calledAt).getTime() : 0,
    current.recalledAt ? new Date(current.recalledAt).getTime() : 0
  )
}

// Dos tonos cortos; se genera con Web Audio, no hace falta ningún archivo de sonido
function playChime() {
  const context = audioContext

  if (!context) {
    return
  }

  const start = context.currentTime

  ;[880, 660, 880].forEach((frequency, index) => {
    const at = start + index * 0.35
    const oscillator = context.createOscillator()
    const gain = context.createGain()

    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.4, at + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(at)
    oscillator.stop(at + 0.32)
  })
}

function announceCall() {
  callFlash.value = true
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    callFlash.value = false
  }, FLASH_MS)

  if (soundOn.value) {
    playChime()
  }
}

// Compara cada refresco con lo que ya se había visto: si hay una llamada nueva, avisa.
// La primera carga solo guarda el estado inicial (no suena al abrir el tablero).
function detectCalls() {
  let newest: LastCall | null = null
  let hasNewCall = false

  for (const service of services.value) {
    const current = queueOf(service.id)?.current as CalledCurrent | null | undefined

    if (!current) {
      continue
    }

    const notifiedAt = notifiedAtOf(current)
    const key = `${current.id}:${notifiedAt}`
    const call: LastCall = {
      code: current.code,
      counterName: current.counterName || (current.counterId ? `Módulo ${current.counterId}` : 'En atención'),
      serviceName: service.name,
      notifiedAt
    }

    if (!newest || call.notifiedAt > newest.notifiedAt) {
      newest = call
    }

    if (!seenCalls.has(key)) {
      seenCalls.add(key)
      hasNewCall = hasNewCall || baselineReady
    }
  }

  baselineReady = true

  if (newest && (!lastCall.value || newest.notifiedAt >= lastCall.value.notifiedAt)) {
    lastCall.value = newest
  }

  if (hasNewCall) {
    announceCall()
  }
}

watch(queues, detectCalls)

async function enterTvMode() {
  tvMode.value = true

  // El clic del usuario permite activar el audio (los navegadores lo bloquean sin un clic)
  try {
    audioContext ??= new AudioContext()
    await audioContext.resume()
  } catch {
    // Sin audio: queda el parpadeo
  }

  // Evita que la pantalla del televisor se apague
  try {
    wakeLock = await navigator.wakeLock?.request('screen') ?? null
  } catch {
    wakeLock = null
  }

  try {
    await document.documentElement.requestFullscreen()
  } catch {
    // El navegador no permite pantalla completa: el modo TV se queda sobre la página
  }
}

async function exitTvMode() {
  tvMode.value = false
  await wakeLock?.release().catch(() => undefined)
  wakeLock = null

  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => undefined)
  }
}

// Al salir con la tecla Esc el navegador cierra la pantalla completa
function onFullscreenChange() {
  if (!document.fullscreenElement && tvMode.value) {
    void exitTvMode()
  }
}

onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreenChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  clearTimeout(flashTimer)
  void wakeLock?.release().catch(() => undefined)
  void audioContext?.close().catch(() => undefined)

  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => undefined)
  }
})

</script>
