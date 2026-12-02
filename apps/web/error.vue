<template>
  <div class="grid min-h-dvh place-items-center px-4 py-16">
    <div class="w-full max-w-md text-center">
      <div class="ticket-shadow">
        <div class="ticket-stub rounded-3xl px-8 pb-8 pt-10" style="--notch-y: 9.5rem">
          <div class="flex h-[7rem] flex-col items-center justify-center">
            <p class="text-sm font-medium text-slate-500">
              {{ notFound ? 'Página no encontrada' : 'Algo salió mal' }}
            </p>
            <p class="mt-1 font-mono text-7xl font-bold tracking-tight text-slate-950">
              {{ error?.statusCode ?? 500 }}
            </p>
          </div>
          <div class="perforation absolute inset-x-6 top-[9.5rem]" aria-hidden="true" />
          <p class="mt-8 text-slate-600">
            {{ notFound
              ? 'Esta dirección no existe o el turno ya no está disponible.'
              : 'No pudimos mostrar esta página. Inténtalo de nuevo en unos segundos.' }}
          </p>
          <button
            type="button"
            class="focus-ring mt-6 w-full rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-700"
            @click="goHome"
          >
            Volver al inicio
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError | null }>()

const notFound = computed(() => props.error?.statusCode === 404)

function goHome() {
  clearError({ redirect: '/' })
}
</script>
