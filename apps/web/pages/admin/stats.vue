<template>
  <section class="space-y-8">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="font-semibold text-teal-700">
          Administración
        </p>
        <h1 class="mt-2 text-3xl font-bold text-slate-950">
          Indicadores de atención
        </h1>
        <p class="mt-2 text-slate-600">
          Resumen del día{{ stats?.date ? ` (${stats.date})` : '' }}, tiempos promedio y horas pico.
        </p>
      </div>

      <div class="flex flex-wrap items-end gap-3">
        <label class="block text-sm">
          <span class="font-medium text-slate-700">Servicio</span>
          <select
            v-model="selectedServiceId"
            class="focus-ring mt-1 block min-w-48 rounded border border-slate-300 bg-white px-3 py-2"
            :disabled="statsStore.loading"
            @change="loadStats"
          >
            <option value="">Todos los servicios</option>
            <option v-for="service in catalog.services" :key="service.id" :value="service.id">
              {{ service.prefix }} · {{ service.name }}
            </option>
          </select>
        </label>

        <button
          class="focus-ring rounded bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:bg-slate-300"
          type="button"
          :disabled="statsStore.loading"
          @click="loadStats"
        >
          {{ statsStore.loading ? 'Actualizando…' : 'Actualizar' }}
        </button>
      </div>
    </div>

    <p
      v-if="statsStore.error"
      class="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ statsStore.error }}
    </p>

    <p v-if="statsStore.loading && !stats" class="text-slate-500">
      Cargando indicadores…
    </p>

    <template v-if="stats">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <article class="rounded-lg border border-slate-200 bg-white p-4">
          <p class="text-sm text-slate-500">
            Emitidos hoy
          </p>
          <p class="mt-1 text-3xl font-bold text-slate-950">
            {{ stats.totals.issued }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            {{ stats.totals.waiting }} en espera · {{ stats.totals.inProgress }} en curso
          </p>
        </article>

        <article class="rounded-lg border border-slate-200 bg-white p-4">
          <p class="text-sm text-slate-500">
            Atendidos
          </p>
          <p class="mt-1 text-3xl font-bold text-teal-700">
            {{ stats.totals.attended }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            Turnos finalizados
          </p>
        </article>

        <article class="rounded-lg border border-slate-200 bg-white p-4">
          <p class="text-sm text-slate-500">
            Cancelados
          </p>
          <p class="mt-1 text-3xl font-bold text-slate-700">
            {{ stats.totals.cancelled }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            Ausencias o bajas
          </p>
        </article>

        <article class="rounded-lg border border-slate-200 bg-white p-4">
          <p class="text-sm text-slate-500">
            Espera promedio
          </p>
          <p class="mt-1 text-3xl font-bold text-slate-950">
            {{ formatMinutes(stats.totals.averageWaitMinutes) }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            Emisión a llamado
          </p>
        </article>

        <article class="rounded-lg border border-slate-200 bg-white p-4">
          <p class="text-sm text-slate-500">
            Atención promedio
          </p>
          <p class="mt-1 text-3xl font-bold text-slate-950">
            {{ formatMinutes(stats.totals.averageAttentionMinutes) }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            Inicio a fin
          </p>
        </article>
      </div>

      <section class="rounded-lg border border-slate-200 bg-white p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-semibold text-slate-950">
              Tickets por hora
            </h2>
            <p class="text-sm text-slate-500">
              Emisión de turnos durante el día (hora de México).
            </p>
          </div>

          <span
            v-if="stats.peakHour"
            class="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800"
          >
            Hora pico: {{ stats.peakHour.label }} ({{ stats.peakHour.issued }} {{ stats.peakHour.issued === 1 ? 'turno' : 'turnos' }})
          </span>
        </div>

        <p
          v-if="visibleHours.length === 0"
          class="mt-6 rounded border border-slate-100 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500"
        >
          Todavía no hay tickets emitidos hoy{{ stats.serviceName ? ` para ${stats.serviceName}` : '' }}.
        </p>

        <div v-else class="mt-6 space-y-4">
          <div class="overflow-x-auto pb-2">
            <div class="flex h-48 min-w-max items-end gap-2 border-b border-slate-200 px-1 pt-6">
              <div
                v-for="bucket in visibleHours"
                :key="bucket.hour"
                class="flex h-full w-11 flex-col items-center justify-end gap-1"
                :title="`${bucket.label} — ${bucket.issued} emitidos, ${bucket.attended} atendidos, ${bucket.cancelled} cancelados`"
              >
                <span class="text-xs font-semibold text-slate-700">
                  {{ bucket.issued }}
                </span>
                <div class="flex w-full flex-1 items-end">
                  <div
                    class="w-full rounded-t transition-all"
                    :class="barClass(bucket)"
                    :style="{ height: barHeight(bucket.issued) }"
                  />
                </div>
              </div>
            </div>

            <div class="mt-2 flex min-w-max gap-2 px-1">
              <div
                v-for="bucket in visibleHours"
                :key="bucket.hour"
                class="w-11 text-center text-xs"
                :class="isPeakHour(bucket) ? 'font-bold text-teal-800' : 'text-slate-500'"
              >
                {{ String(bucket.hour).padStart(2, '0') }}h
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span class="inline-flex items-center gap-1.5">
              <span class="inline-block size-3 rounded-sm bg-teal-600" />
              Hora pico
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="inline-block size-3 rounded-sm bg-teal-300" />
              Turnos emitidos
            </span>
          </div>
        </div>
      </section>

      <div class="grid gap-6 lg:grid-cols-2">
        <div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div class="border-b border-slate-200 px-4 py-3">
            <h2 class="text-lg font-semibold text-slate-950">
              Tiempo promedio por módulo
            </h2>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-slate-600">
                <tr>
                  <th class="px-4 py-2 font-medium">Módulo</th>
                  <th class="px-4 py-2 text-right font-medium">Atendidos</th>
                  <th class="px-4 py-2 text-right font-medium">Cancelados</th>
                  <th class="px-4 py-2 text-right font-medium">Espera prom.</th>
                  <th class="px-4 py-2 text-right font-medium">Atención prom.</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="stats.byCounter.length === 0">
                  <td colspan="5" class="px-4 py-6 text-center text-slate-500">
                    Sin módulos registrados para este servicio.
                  </td>
                </tr>
                <tr
                  v-for="counter in stats.byCounter"
                  :key="counter.counterId ?? 'sin-modulo'"
                  class="border-t border-slate-100"
                >
                  <td class="px-4 py-2 font-medium text-slate-900">{{ counter.counterName }}</td>
                  <td class="px-4 py-2 text-right">{{ counter.attended }}</td>
                  <td class="px-4 py-2 text-right">{{ counter.cancelled }}</td>
                  <td class="px-4 py-2 text-right">{{ formatMinutes(counter.averageWaitMinutes) }}</td>
                  <td class="px-4 py-2 text-right font-semibold text-slate-900">{{ formatMinutes(counter.averageAttentionMinutes) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div class="border-b border-slate-200 px-4 py-3">
            <h2 class="text-lg font-semibold text-slate-950">
              Tiempo promedio por operador
            </h2>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-slate-600">
                <tr>
                  <th class="px-4 py-2 font-medium">Operador</th>
                  <th class="px-4 py-2 text-right font-medium">Atendidos</th>
                  <th class="px-4 py-2 text-right font-medium">Cancelados</th>
                  <th class="px-4 py-2 text-right font-medium">Espera prom.</th>
                  <th class="px-4 py-2 text-right font-medium">Atención prom.</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="stats.byOperator.length === 0">
                  <td colspan="5" class="px-4 py-6 text-center text-slate-500">
                    Sin atenciones por operador registradas hoy.
                  </td>
                </tr>
                <tr
                  v-for="operator in stats.byOperator"
                  :key="operator.operatorId ?? 'sin-operador'"
                  class="border-t border-slate-100"
                >
                  <td class="px-4 py-2 font-medium text-slate-900">{{ operator.operatorName }}</td>
                  <td class="px-4 py-2 text-right">{{ operator.attended }}</td>
                  <td class="px-4 py-2 text-right">{{ operator.cancelled }}</td>
                  <td class="px-4 py-2 text-right">{{ formatMinutes(operator.averageWaitMinutes) }}</td>
                  <td class="px-4 py-2 text-right font-semibold text-slate-900">{{ formatMinutes(operator.averageAttentionMinutes) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import type { HourlyTicketStat } from '~/types/api'

definePageMeta({
  middleware: 'admin'
})

const statsStore = useStatsStore()
const catalog = useCatalogStore()

const selectedServiceId = ref('')
const stats = computed(() => statsStore.todayStats)

const visibleHours = computed<HourlyTicketStat[]>(() => {
  const buckets = stats.value?.byHour ?? []
  const active = buckets.filter((item) => item.issued > 0 || item.attended > 0 || item.cancelled > 0)

  if (active.length === 0) {
    return []
  }

  const firstHour = Math.min(8, ...active.map((item) => item.hour))
  const lastHour = Math.max(18, ...active.map((item) => item.hour))

  return buckets.filter((item) => item.hour >= firstHour && item.hour <= lastHour)
})

const maxIssued = computed(() => Math.max(1, ...visibleHours.value.map((item) => item.issued)))

function isPeakHour(bucket: HourlyTicketStat) {
  return Boolean(stats.value?.peakHour && bucket.issued > 0 && bucket.issued === stats.value.peakHour.issued)
}

function barClass(bucket: HourlyTicketStat) {
  if (bucket.issued === 0) {
    return 'bg-slate-100'
  }
  return isPeakHour(bucket) ? 'bg-teal-600' : 'bg-teal-300'
}

function barHeight(issued: number) {
  if (issued === 0) {
    return '2px'
  }
  return `${Math.max(8, Math.round((issued / maxIssued.value) * 100))}%`
}

function formatMinutes(minutes: number | null) {
  return minutes === null ? '—' : `${minutes} min`
}

function loadStats() {
  return statsStore.fetchTodayStats(selectedServiceId.value)
}

onMounted(async () => {
  await Promise.all([
    catalog.fetchServices(),
    loadStats()
  ])
})
</script>
