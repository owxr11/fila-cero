<template>
  <aside
    v-if="organization"
    class="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    aria-label="Datos del establecimiento"
  >
    <span class="absolute inset-y-0 left-0 w-1 bg-teal-500" aria-hidden="true" />
    <p class="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
      {{ preview ? 'Así lo verán los visitantes' : 'Estás en' }}
    </p>
    <p class="mt-1 text-lg font-semibold text-slate-950">
      {{ organization.name }}
    </p>
    <p v-if="organization.message" class="mt-2 text-slate-600">
      {{ organization.message }}
    </p>
    <dl
      v-if="organization.schedule || organization.address"
      class="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2"
    >
      <div v-if="organization.schedule" class="flex gap-2.5">
        <svg class="mt-0.5 size-4 shrink-0 text-teal-600" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
          <circle cx="10" cy="10" r="7.25" />
          <path d="M10 6v4l2.5 1.5" stroke-linecap="round" />
        </svg>
        <div>
          <dt class="sr-only">Horario</dt>
          <dd class="text-slate-700">{{ organization.schedule }}</dd>
        </div>
      </div>
      <div v-if="organization.address" class="flex gap-2.5">
        <svg class="mt-0.5 size-4 shrink-0 text-teal-600" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
          <path d="M10 17.5s5.5-4.6 5.5-9a5.5 5.5 0 1 0-11 0c0 4.4 5.5 9 5.5 9Z" stroke-linejoin="round" />
          <circle cx="10" cy="8.5" r="2" />
        </svg>
        <div>
          <dt class="sr-only">Dirección</dt>
          <dd class="text-slate-700">{{ organization.address }}</dd>
        </div>
      </div>
    </dl>
  </aside>
</template>

<script setup lang="ts">
import type { Organization } from '~/types/api'

// Con preview se muestran los datos que se están editando, sin pedirlos a la API
const props = defineProps<{
  preview?: Pick<Organization, 'name' | 'message' | 'schedule' | 'address'>
}>()

const store = useOrganizationStore()
const organization = computed(() => props.preview ?? store.organization)

onMounted(() => {
  if (!props.preview && !store.organization) {
    store.fetchOrganization()
  }
})
</script>
