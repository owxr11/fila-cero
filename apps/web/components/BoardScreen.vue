<template>
  <div
    class="flex flex-col overflow-hidden bg-white"
    :class="fullscreen ? 'h-dvh' : 'rounded-3xl border border-slate-200 shadow-lg'"
  >
    <div class="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,2fr)]">
      <!-- Columna izquierda: nombre del lugar y últimos llamados -->
      <aside class="flex flex-col gap-6 bg-teal-50/70 p-5 sm:p-7" :class="fullscreen ? 'lg:p-10' : ''">
        <div class="text-center">
          <p class="font-extrabold tracking-tight text-teal-700" :class="fullscreen ? 'text-4xl xl:text-5xl' : 'text-3xl'">
            {{ organizationName }}
          </p>
          <p class="mt-1 font-medium text-teal-600/80" :class="fullscreen ? 'text-xl' : 'text-sm'">
            Turnos de atención
          </p>
        </div>

        <div class="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-teal-100">
          <div
            class="grid grid-cols-[1fr_auto] bg-teal-600 px-5 py-3 font-bold text-white"
            :class="fullscreen ? 'text-xl' : 'text-sm'"
          >
            <span>Turno</span>
            <span>Módulo</span>
          </div>
          <ul v-if="recentCalls.length" class="divide-y divide-teal-50">
            <li
              v-for="(call, index) in recentCalls"
              :key="`${call.code}-${call.notifiedAt}`"
              class="grid grid-cols-[1fr_auto] items-center gap-3 px-5"
              :class="[fullscreen ? 'py-4' : 'py-3', index === 0 ? 'bg-teal-50/60' : '']"
            >
              <span>
                <span class="block font-extrabold text-teal-700" :class="fullscreen ? 'text-4xl' : 'text-2xl'">{{ call.code }}</span>
                <span class="block text-slate-500" :class="fullscreen ? 'text-base' : 'text-xs'">{{ call.serviceName }}</span>
              </span>
              <span class="text-right font-bold text-slate-800" :class="fullscreen ? 'text-3xl' : 'text-xl'">
                {{ moduleNumber(call.counterName) }}
              </span>
            </li>
          </ul>
          <p v-else class="px-5 py-8 text-center text-slate-500" :class="fullscreen ? 'text-xl' : 'text-sm'">
            Aquí aparecerán los turnos que se vayan llamando.
          </p>
        </div>
      </aside>

      <!-- Zona principal: turno llamado en grande -->
      <div class="flex min-h-0 flex-col">
        <div
          class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-6"
          :class="[
            fullscreen ? 'py-6' : 'py-10',
            callFlash ? 'bg-amber-100' : 'bg-gradient-to-br from-teal-100 via-teal-50 to-white'
          ]"
          role="status"
          aria-live="assertive"
        >
          <!-- Círculos decorativos -->
          <div class="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-white/50" aria-hidden="true" />
          <div class="pointer-events-none absolute -bottom-32 -right-20 size-[28rem] rounded-full bg-teal-200/40" aria-hidden="true" />

          <div
            class="relative grid aspect-square place-items-center rounded-full bg-white/85 text-center shadow-lg ring-8 backdrop-blur"
            :class="[
              fullscreen ? 'w-[min(54vh,38rem)]' : 'w-[min(80vw,22rem)] sm:w-[24rem]',
              callFlash ? 'animate-pulse ring-amber-300' : 'ring-teal-200/70'
            ]"
          >
            <div v-if="lastCall" class="px-6">
              <p class="font-bold uppercase tracking-[0.2em] text-teal-600" :class="fullscreen ? 'text-3xl' : 'text-lg'">
                Turno
              </p>
              <p
                class="font-extrabold leading-none tracking-tight text-teal-800"
                :style="{ fontSize: fullscreen ? 'clamp(4.5rem, 13vh, 10rem)' : 'clamp(4.5rem, 18vw, 6.5rem)' }"
              >
                {{ lastCall.code }}
              </p>
              <p class="mt-3 font-bold uppercase tracking-[0.2em] text-teal-600" :class="fullscreen ? 'text-2xl' : 'text-base'">
                {{ moduleLabel(lastCall.counterName) }}
              </p>
              <p
                class="font-extrabold leading-none text-teal-800"
                :class="fullscreen ? '' : 'text-5xl'"
                :style="fullscreen ? { fontSize: 'clamp(3rem, 9vh, 6rem)' } : undefined"
              >
                {{ moduleNumber(lastCall.counterName) }}
              </p>
              <p class="mt-3 text-slate-500" :class="fullscreen ? 'text-2xl' : 'text-sm'">
                {{ lastCall.serviceName }}
              </p>
            </div>
            <div v-else class="px-8">
              <p class="font-bold text-teal-700" :class="fullscreen ? 'text-4xl' : 'text-2xl'">
                Aún no hay llamados
              </p>
              <p class="mt-2 text-slate-500" :class="fullscreen ? 'text-2xl' : 'text-base'">
                En cuanto llamen un turno lo verás aquí.
              </p>
            </div>
          </div>
        </div>

        <!-- Tiempo y espera por servicio -->
        <div class="border-t border-teal-100 bg-white px-5 py-4 sm:px-7" :class="fullscreen ? 'lg:py-6' : ''">
          <p class="text-center font-semibold uppercase tracking-[0.12em] text-teal-700" :class="fullscreen ? 'text-lg' : 'text-xs'">
            Espera aproximada por servicio
          </p>
          <ul class="mt-3 grid gap-3" :class="services.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'">
            <li
              v-for="service in services"
              :key="service.id"
              class="flex min-w-0 items-center gap-3 overflow-hidden rounded-2xl bg-teal-50/60 px-4 py-3"
            >
              <span class="grid shrink-0 place-items-center rounded-full bg-white text-teal-600 ring-2 ring-teal-200" :class="fullscreen ? 'size-14' : 'size-11'">
                <svg :class="fullscreen ? 'size-7' : 'size-5'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" stroke-linecap="round" />
                </svg>
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold text-slate-700" :class="fullscreen ? 'text-xl' : 'text-sm'">{{ service.name }}</span>
                <span class="block font-extrabold leading-tight text-teal-700 [overflow-wrap:anywhere]" :class="fullscreen ? 'text-xl 2xl:text-[1.7rem]' : 'text-base'">{{ waitText(service.id) }}</span>
                <span class="block text-slate-500" :class="fullscreen ? 'text-base' : 'text-xs'">
                  {{ waitingCount(service.id) === 1 ? '1 persona en espera' : `${waitingCount(service.id)} personas en espera` }}
                </span>
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Barra inferior: bienvenida y hora -->
    <footer
      class="flex items-center justify-between gap-4 bg-teal-600 px-5 text-white sm:px-7"
      :class="fullscreen ? 'py-5 text-2xl' : 'py-3 text-sm'"
    >
      <span class="font-extrabold">FilaCero</span>
      <span class="hidden flex-1 truncate text-center text-teal-50 sm:block">
        {{ welcomeMessage }}
      </span>
      <time class="font-bold" :datetime="clockIso">{{ clock }}</time>
    </footer>
  </div>
</template>

<script setup lang="ts">
import type { QueueView, Service } from '~/types/api'

export interface BoardCall {
  code: string
  counterName: string
  serviceName: string
  notifiedAt: number
}

const props = defineProps<{
  services: Service[]
  queues: Record<string, QueueView>
  lastCall: BoardCall | null
  recentCalls: BoardCall[]
  callFlash: boolean
  fullscreen?: boolean
}>()

const organizationStore = useOrganizationStore()

const organizationName = computed(() => organizationStore.organization?.name || 'FilaCero')
const welcomeMessage = computed(() =>
  organizationStore.organization?.message || 'Bienvenido. Por favor espera tu turno, te llamaremos en pantalla.'
)

function queueOf(serviceId: string) {
  return props.queues[serviceId]
}

function waitingCount(serviceId: string) {
  return queueOf(serviceId)?.waiting.length ?? 0
}

function waitText(serviceId: string) {
  const queue = queueOf(serviceId)
  if (!queue || !queue.waiting.length) {
    return 'Sin espera'
  }
  if (queue.estimate) {
    return shortRange(queue.estimate.rangeText)
  }
  return `≈ ${queue.estimatedMinutes ?? 0} min`
}

// "entre 5 y 10 minutos (aproximado)" -> "Entre 5 y 10 minutos": el título ya dice que es aproximado
function shortRange(text: string) {
  const clean = text.replace(/\s*\(aproximado\)\s*$/i, '').trim()
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

// "Módulo 1" se muestra como MÓDULO / 1, igual que en las pantallas de sala
function moduleLabel(counterName: string) {
  return /^m[oó]dulo\s+/i.test(counterName) ? 'Módulo' : 'Pasa a'
}

function moduleNumber(counterName: string) {
  return counterName.replace(/^m[oó]dulo\s+/i, '')
}

// Reloj de la barra inferior
const now = ref(new Date())
let clockTimer: ReturnType<typeof setInterval> | undefined

const clock = computed(() => now.value.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }))
const clockIso = computed(() => now.value.toISOString())

onMounted(() => {
  if (!organizationStore.organization) {
    organizationStore.fetchOrganization()
  }
  clockTimer = setInterval(() => {
    now.value = new Date()
  }, 15_000)
})

onBeforeUnmount(() => {
  clearInterval(clockTimer)
})
</script>
