<template>
  <header class="glass sticky top-0 z-[var(--z-header)]">
    <nav
      class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
      aria-label="Navegación principal"
    >
      <NuxtLink to="/" class="flex items-center gap-2.5 rounded-lg font-semibold tracking-tight text-slate-950">
        <BrandMark />
        <span class="text-[1.05rem]">FilaCero</span>
      </NuxtLink>

      <!-- Escritorio -->
      <div class="hidden items-center gap-1 text-sm lg:flex">
        <NuxtLink
          v-for="link in mainLinks"
          :key="link.to"
          :to="link.to"
          class="nav-link"
          :class="{ 'nav-link-active': isActive(link.to) }"
          :aria-current="isActive(link.to) ? 'page' : undefined"
        >
          {{ link.label }}
        </NuxtLink>

        <div v-if="adminLinks.length" ref="menuRoot" class="relative">
          <button
            type="button"
            class="nav-link inline-flex items-center gap-1"
            :class="{ 'nav-link-active': adminActive }"
            :aria-expanded="adminOpen"
            aria-haspopup="true"
            aria-controls="menu-gestion"
            @click="adminOpen = !adminOpen"
          >
            Gestión
            <svg class="size-4 transition-transform" :class="{ 'rotate-180': adminOpen }" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.06l3.71-3.83a.75.75 0 1 1 1.08 1.04l-4.25 4.39a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" clip-rule="evenodd" />
            </svg>
          </button>

          <Transition
            enter-active-class="transition duration-150 ease-out"
            enter-from-class="opacity-0 -translate-y-1"
            leave-active-class="transition duration-100 ease-in"
            leave-to-class="opacity-0 -translate-y-1"
          >
            <div
              v-if="adminOpen"
              id="menu-gestion"
              class="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
            >
              <NuxtLink
                v-for="link in adminLinks"
                :key="link.to"
                :to="link.to"
                class="flex flex-col rounded-lg px-3 py-2 hover:bg-slate-50"
                :class="{ 'bg-teal-50 hover:bg-teal-50': isActive(link.to) }"
                :aria-current="isActive(link.to) ? 'page' : undefined"
              >
                <span class="font-medium text-slate-900">{{ link.label }}</span>
                <span class="text-xs text-slate-500">{{ link.hint }}</span>
              </NuxtLink>
            </div>
          </Transition>
        </div>

        <span class="mx-2 h-6 w-px bg-slate-200" aria-hidden="true" />

        <template v-if="auth.isAuthenticated">
          <span class="flex items-center gap-2 pr-1">
            <span class="grid size-8 place-items-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-700">
              {{ initials }}
            </span>
            <span class="flex flex-col leading-tight">
              <span class="max-w-[10rem] truncate font-medium text-slate-900">{{ auth.user?.name }}</span>
              <span class="text-xs text-slate-500">{{ roleLabel }}</span>
            </span>
          </span>
          <button
            class="focus-ring rounded-lg px-3 py-2 font-medium text-slate-600 hover:bg-teal-50 hover:text-teal-800"
            type="button"
            @click="logout"
          >
            Salir
          </button>
        </template>

        <NuxtLink
          v-else
          class="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white shadow-sm hover:bg-teal-700"
          to="/login"
        >
          Entrar
        </NuxtLink>
      </div>

      <!-- Móvil -->
      <button
        type="button"
        class="focus-ring grid size-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
        :aria-expanded="mobileOpen"
        aria-controls="menu-movil"
        :aria-label="mobileOpen ? 'Cerrar menú' : 'Abrir menú'"
        @click="mobileOpen = !mobileOpen"
      >
        <svg v-if="!mobileOpen" class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h10" />
        </svg>
        <svg v-else class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </nav>

    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0 -translate-y-2"
    >
      <div v-if="mobileOpen" id="menu-movil" class="border-t border-slate-200/70 lg:hidden">
        <div class="mx-auto max-w-6xl space-y-1 px-4 py-3 sm:px-6">
          <NuxtLink
            v-for="link in [...mainLinks, ...adminLinks]"
            :key="link.to"
            :to="link.to"
            class="flex items-center justify-between rounded-lg px-3 py-2.5 font-medium text-slate-700 hover:bg-slate-100"
            :class="{ 'bg-teal-50 text-teal-900 hover:bg-teal-50': isActive(link.to) }"
            :aria-current="isActive(link.to) ? 'page' : undefined"
          >
            {{ link.label }}
          </NuxtLink>

          <div class="mt-2 border-t border-slate-200/70 pt-3">
            <div v-if="auth.isAuthenticated" class="flex items-center justify-between gap-3 px-3">
              <span class="flex flex-col leading-tight">
                <span class="font-medium text-slate-900">{{ auth.user?.name }}</span>
                <span class="text-xs text-slate-500">{{ roleLabel }}</span>
              </span>
              <button
                class="focus-ring rounded-lg bg-slate-100 px-4 py-2 font-medium text-slate-800 hover:bg-slate-200"
                type="button"
                @click="logout"
              >
                Salir
              </button>
            </div>
            <NuxtLink
              v-else
              to="/login"
              class="block rounded-lg bg-teal-600 px-4 py-2.5 text-center font-semibold text-white"
            >
              Entrar
            </NuxtLink>
          </div>
        </div>
      </div>
    </Transition>
  </header>
</template>

<script setup lang="ts">
const auth = useAuthStore()
const route = useRoute()

const adminOpen = ref(false)
const mobileOpen = ref(false)
const menuRoot = ref<HTMLElement | null>(null)

interface NavLink {
  to: string
  label: string
  hint?: string
}

const mainLinks = computed<NavLink[]>(() => {
  const links: NavLink[] = [
    { to: '/', label: 'Sacar turno' },
    { to: '/board', label: 'Tablero' }
  ]
  if (auth.isOperator) {
    links.push({ to: '/operator', label: 'Operador' })
  }
  return links
})

const adminLinks = computed<NavLink[]>(() => {
  const links: NavLink[] = []
  if (auth.isAdmin) {
    links.push(
      { to: '/admin', label: 'Servicios y módulos', hint: 'Catálogo de atención' },
      { to: '/admin/users', label: 'Usuarios', hint: 'Roles y accesos' },
      { to: '/admin/settings', label: 'Establecimiento', hint: 'Nombre, horario y mensaje' }
    )
  }
  if (auth.isOperator) {
    links.push({ to: '/admin/history', label: 'Historial', hint: 'Atenciones y tiempos' })
  }
  if (auth.isAdmin) {
    links.push({ to: '/admin/stats', label: 'Indicadores', hint: 'Resumen del día' })
  }
  return links
})

const roleLabels: Record<string, string> = {
  ADMIN: 'Administrador',
  OPERATOR: 'Operador',
  VISITOR: 'Visitante'
}

const roleLabel = computed(() => roleLabels[auth.role ?? ''] ?? '')

const initials = computed(() => {
  const name = auth.user?.name?.trim() ?? ''
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
})

function isActive(to: string) {
  return route.path === to || route.path === `${to}/`
}

const adminActive = computed(() => adminLinks.value.some((link) => isActive(link.to)))

// Cierra los menús al cambiar de página
watch(() => route.fullPath, () => {
  adminOpen.value = false
  mobileOpen.value = false
})

function onDocumentClick(event: MouseEvent) {
  if (adminOpen.value && menuRoot.value && !menuRoot.value.contains(event.target as Node)) {
    adminOpen.value = false
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    adminOpen.value = false
    mobileOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})

async function logout() {
  await auth.logout()
  await navigateTo('/login')
}
</script>

<style scoped>
.nav-link {
  border-radius: 0.6rem;
  padding: 0.5rem 0.8rem;
  font-weight: 500;
  color: var(--color-slate-600);
}

.nav-link:hover {
  background-color: var(--color-slate-100);
  color: var(--color-slate-900);
}

.nav-link-active,
.nav-link-active:hover {
  background-color: var(--color-teal-600);
  color: #fff;
}
</style>
