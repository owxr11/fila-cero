<template>
  <section class="space-y-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="eyebrow">
          Tablero público
        </p>
        <h1 class="mt-3 text-3xl font-bold text-slate-950 sm:text-4xl">
          Turnos en sala
        </h1>
        <p class="mt-1 text-slate-600">
          Así se ve la pantalla de la sala de espera. Se actualiza sola cada 5 segundos.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-3 sm:justify-end">
        <div v-if="lastUpdated" class="flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
          <span class="relative flex size-2" aria-hidden="true">
            <span class="absolute inline-flex size-full animate-ping rounded-full bg-teal-400 opacity-75" />
            <span class="relative inline-flex size-2 rounded-full bg-teal-500" />
          </span>
          <span>En vivo · {{ lastUpdated }}</span>
        </div>
        <button
          type="button"
          class="focus-ring inline-flex items-center gap-2 rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
          @click="enterTvMode"
        >
          <svg class="size-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <rect x="2.5" y="3.5" width="15" height="10" rx="1.5" />
            <path d="M7 16.5h6" stroke-linecap="round" />
          </svg>
          Pantalla completa (modo TV)
        </button>
      </div>
    </div>

    <p v-if="error" role="alert" class="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-red-800">
      {{ error }}
    </p>

    <div v-if="pending" class="skeleton h-[34rem] rounded-3xl" aria-busy="true" aria-label="Cargando tablero" />

    <div
      v-else-if="!services.length"
      class="rounded-3xl border-2 border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center"
    >
      <p class="text-lg font-semibold text-slate-800">
        Por ahora no hay servicios disponibles
      </p>
    </div>

    <BoardScreen
      v-else
      class="animate-rise"
      :services="services"
      :queues="queues"
      :last-call="lastCall"
      :recent-calls="recentCalls"
      :call-flash="callFlash"
    />

    <Teleport to="body">
      <div
        v-if="tvMode"
        class="fixed inset-0 z-[var(--z-overlay)] bg-white"
        role="region"
        aria-label="Tablero en pantalla completa"
      >
        <BoardScreen
          fullscreen
          :services="services"
          :queues="queues"
          :last-call="lastCall"
          :recent-calls="recentCalls"
          :call-flash="callFlash"
        />

        <!-- Controles discretos: se ven al pasar el cursor por la esquina -->
        <div class="absolute right-4 top-4 flex gap-2 opacity-30 transition-opacity hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            class="focus-ring rounded-full bg-white px-4 py-2 font-semibold text-teal-800 shadow-md ring-1 ring-teal-100 hover:bg-teal-50"
            :aria-pressed="soundOn"
            @click="soundOn = !soundOn"
          >
            {{ soundOn ? 'Sonido activado' : 'Sonido apagado' }}
          </button>
          <button
            type="button"
            class="focus-ring rounded-full bg-teal-600 px-4 py-2 font-semibold text-white shadow-md hover:bg-teal-700"
            @click="exitTvMode"
          >
            Salir
          </button>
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
// Últimos turnos llamados, para la tabla de la pantalla (el más reciente primero)
const recentCalls = ref<LastCall[]>([])
const RECENT_LIMIT = 6

const seenCalls = new Set<string>()
let baselineReady = false
let flashTimer: ReturnType<typeof setTimeout> | undefined
let audioContext: AudioContext | undefined
let wakeLock: WakeLockSentinel | null = null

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
      recentCalls.value = [call, ...recentCalls.value.filter((item) => item.code !== call.code)]
        .sort((a, b) => b.notifiedAt - a.notifiedAt)
        .slice(0, RECENT_LIMIT)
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
