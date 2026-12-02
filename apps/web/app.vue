<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#contenido"
      class="sr-only z-[var(--z-overlay)] rounded-md bg-slate-900 px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
    >
      Saltar al contenido
    </a>

    <AppHeader />

    <main id="contenido" class="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-10 lg:px-8">
      <NuxtPage />
    </main>

    <footer class="border-t border-slate-200/70">
      <div class="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p class="flex items-center gap-2">
          <span class="font-semibold text-slate-700">FilaCero</span>
          <span aria-hidden="true">·</span>
          <span>Turnos digitales sin filas físicas</span>
        </p>
        <nav class="flex gap-4" aria-label="Enlaces del pie de página">
          <NuxtLink to="/" class="hover:text-slate-900">
            Sacar turno
          </NuxtLink>
          <NuxtLink to="/board" class="hover:text-slate-900">
            Tablero
          </NuxtLink>
          <NuxtLink v-if="!auth.isAuthenticated" to="/login" class="hover:text-slate-900">
            Acceso del personal
          </NuxtLink>
        </nav>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
const auth = useAuthStore()

onMounted(async () => {
  auth.restoreSession()

  // Refresca los datos del usuario (por si cambió su rol); si la sesión ya no es válida, se limpia
  if (auth.isAuthenticated) {
    await auth.loadMe().catch(() => auth.clearSession())
  }
})
</script>
