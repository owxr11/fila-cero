<template>
  <section class="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg lg:grid-cols-[1fr_1.1fr]">
    <!-- Panel de marca -->
    <div class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-teal-500 via-teal-600 to-teal-800 p-10 text-teal-50 lg:flex">
      <div
        class="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-white/20 blur-3xl"
        aria-hidden="true"
      />
      <div class="relative flex items-center gap-3">
        <BrandMark size="lg" class="ring-2 ring-white/40" />
        <span class="text-lg font-semibold text-white">FilaCero</span>
      </div>

      <!-- Boleto decorativo -->
      <div class="relative my-10" aria-hidden="true">
        <div class="w-64 rotate-[-4deg] rounded-2xl bg-white/15 p-5 ring-1 ring-white/30 backdrop-blur">
          <p class="text-xs text-teal-100">Trámites</p>
          <p class="mt-1 font-mono text-5xl font-bold tracking-tight text-white">B-014</p>
          <div class="my-4 border-t-2 border-dashed border-white/30" />
          <div class="flex items-center justify-between text-xs">
            <span class="text-teal-100">Delante de ti</span>
            <span class="font-mono font-semibold text-white">3 personas</span>
          </div>
        </div>
      </div>

      <div class="relative">
        <p class="text-2xl font-semibold leading-snug tracking-tight text-white">
          {{ quote }}
        </p>
        <p class="mt-3 text-sm text-teal-100">
          {{ quoteNote }}
        </p>
      </div>
    </div>

    <!-- Formulario -->
    <div class="p-6 sm:p-10 lg:p-12">
      <p class="eyebrow">
        {{ eyebrow }}
      </p>
      <h1 class="mt-3 text-3xl font-bold text-slate-950">
        {{ title }}
      </h1>
      <p class="mt-2 max-w-sm text-slate-600">
        {{ subtitle }}
      </p>
      <div class="mt-8">
        <slot />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  subtitle: string
  quote: string
  quoteNote: string
}>()
</script>
