<template>
  <section class="space-y-8">
    <!-- Bienvenida -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-500 via-teal-600 to-teal-700 px-6 py-8 text-white shadow-md sm:px-10 sm:py-10">
      <div class="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-white/15" aria-hidden="true" />
      <div class="pointer-events-none absolute -bottom-24 right-24 size-56 rounded-full bg-white/10" aria-hidden="true" />

      <div class="relative max-w-2xl">
        <p class="text-sm font-semibold text-teal-100">
          {{ organization?.name ? `Bienvenido a ${organization.name}` : 'Bienvenido' }}
        </p>
        <h1 class="mt-2 text-3xl font-extrabold leading-tight sm:text-5xl">
          ¿Qué trámite vas a realizar?
        </h1>
        <p class="mt-3 text-base text-teal-50 sm:text-lg">
          Toca un servicio y recibe tu turno al instante. No necesitas cuenta.
        </p>
      </div>

      <ol class="relative mt-7 flex flex-wrap gap-2 sm:gap-3">
        <li
          v-for="(step, index) in steps"
          :key="step"
          class="flex items-center gap-2 rounded-full bg-white/15 py-1.5 pl-1.5 pr-4 text-sm font-medium ring-1 ring-white/25"
        >
          <span class="grid size-7 place-items-center rounded-full bg-white text-sm font-bold text-teal-700">{{ index + 1 }}</span>
          {{ step }}
        </li>
      </ol>
    </div>

    <p
      v-if="error"
      role="alert"
      class="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-red-800"
    >
      {{ error }}
    </p>

    <div
      v-if="existing"
      role="alert"
      class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900"
    >
      <span>Ya tienes un turno activo: <strong class="text-lg">{{ existing.code }}</strong></span>
      <NuxtLink
        :to="`/ticket/${existing.ticketId}`"
        class="rounded-full bg-amber-500 px-5 py-2 font-semibold text-white hover:bg-amber-600"
      >
        Ver mi turno
      </NuxtLink>
    </div>

    <!-- Servicios, como en un kiosco -->
    <div>
      <h2 class="mb-4 text-xl font-bold text-slate-900">
        Elige un servicio
      </h2>

      <div v-if="pending" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Cargando servicios">
        <div v-for="n in 3" :key="n" class="skeleton h-36 rounded-3xl" />
      </div>

      <div
        v-else-if="!services.length"
        class="rounded-3xl border-2 border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center"
      >
        <p class="text-lg font-semibold text-slate-800">
          Por ahora no hay servicios disponibles
        </p>
        <p class="mt-1 text-slate-500">
          Vuelve a intentarlo en unos minutos o pregunta en recepción.
        </p>
      </div>

      <ul v-else class="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="service in services" :key="service.id">
          <button
            type="button"
            class="group focus-ring flex h-full w-full items-center gap-5 rounded-3xl border-2 border-teal-100 bg-white p-5 text-left shadow-sm hover:-translate-y-0.5 hover:border-teal-500 hover:shadow-md disabled:translate-y-0 disabled:opacity-60 sm:flex-col sm:items-start sm:p-6"
            :disabled="loadingId !== null"
            :aria-label="`Tomar turno para ${service.name}`"
            @click="takeTicket(service.id)"
          >
            <span class="grid size-16 shrink-0 place-items-center rounded-2xl bg-teal-50 text-3xl font-extrabold text-teal-700 group-hover:bg-teal-600 group-hover:text-white">
              {{ service.prefix }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-2xl font-bold text-slate-900">{{ service.name }}</span>
              <span class="mt-1 inline-flex items-center gap-1.5 font-semibold text-teal-700">
                <template v-if="loadingId === service.id">
                  <svg class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".25" stroke-width="3" />
                    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
                  </svg>
                  Generando tu turno...
                </template>
                <template v-else>
                  Tomar turno
                  <svg class="size-4 transition-transform group-hover:translate-x-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fill-rule="evenodd" d="M3 10a.75.75 0 0 1 .75-.75h10.64l-3.22-3.22a.75.75 0 1 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 1 1-1.06-1.06l3.22-3.22H3.75A.75.75 0 0 1 3 10Z" clip-rule="evenodd" />
                  </svg>
                </template>
              </span>
            </span>
          </button>
        </li>
      </ul>
    </div>

    <!-- Datos del lugar y tablero -->
    <div class="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <OrganizationBanner />
      <NuxtLink
        to="/board"
        class="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-300"
      >
        <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white">
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <rect x="3" y="4" width="18" height="12" rx="2" />
            <path d="M8 20h8M12 16v4" stroke-linecap="round" />
          </svg>
        </span>
        <span>
          <span class="block font-bold text-slate-900">Ver el tablero de turnos</span>
          <span class="text-sm text-slate-500">Mira qué turno se está atendiendo ahora</span>
        </span>
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Service } from '~/types/api'
import { ApiError } from '~/composables/useApi'

const { request } = useApi()
const ticketsStore = useTicketsStore()

const services = ref<Service[]>([])
const pending = ref(true)
const error = ref('')
const existing = ref<{ ticketId: string; code: string } | null>(null)
const loadingId = ref<string | null>(null)

const steps = [
  'Elige tu trámite',
  'Recibe tu turno',
  'Espera tu llamado'
]

const organizationStore = useOrganizationStore()
const organization = computed(() => organizationStore.organization)

onMounted(async () => {
  try {
    // Solo servicios activos
    services.value = await request<Service[]>('/services', {
      query: { active: 'true' }
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudieron cargar los servicios.'
  } finally {
    pending.value = false
  }
})

async function takeTicket(serviceId: string) {
  if (loadingId.value !== null) return

  error.value = ''
  existing.value = null
  loadingId.value = serviceId

  try {
    const ticket = await ticketsStore.issueTicket(serviceId)
    await navigateTo(`/ticket/${ticket.id}`)
  } catch (e) {
    if (e instanceof ApiError && e.code === 'ACTIVE_TICKET_EXISTS') {
      existing.value = e.details as { ticketId: string; code: string }
    } else {
      error.value = e instanceof Error ? e.message : 'No se pudo emitir el turno.'
    }
  } finally {
    loadingId.value = null
  }
}
</script>
