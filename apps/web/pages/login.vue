<template>
  <AuthShell
    eyebrow="Acceso del personal"
    title="Iniciar sesión"
    subtitle="Para operadores y administradores. Para sacar un turno no necesitas cuenta."
    quote="Cada turno, en orden y sin números repetidos."
    quote-note="Llama, atiende y da seguimiento desde cualquier módulo."
  >
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <label class="block">
        <span class="text-sm font-medium text-slate-700">Correo</span>
        <input
          v-model="form.email"
          class="focus-ring mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5"
          autocomplete="email"
          placeholder="nombre@correo.com"
          required
          type="email"
        >
      </label>

      <label class="block">
        <span class="text-sm font-medium text-slate-700">Contraseña</span>
        <span class="relative mt-1.5 block">
          <input
            v-model="form.password"
            class="focus-ring w-full rounded-lg border border-slate-300 py-2.5 pl-3.5 pr-24"
            autocomplete="current-password"
            required
            :type="showPassword ? 'text' : 'password'"
          >
          <button
            type="button"
            class="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            {{ showPassword ? 'Ocultar' : 'Mostrar' }}
          </button>
        </span>
      </label>

      <p v-if="localError || auth.error" class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700" role="alert">
        {{ localError || auth.error }}
      </p>

      <button
        class="focus-ring flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white shadow-sm hover:bg-teal-700 disabled:bg-slate-300"
        :disabled="auth.loading"
        type="submit"
      >
        <svg v-if="auth.loading" class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".25" stroke-width="3" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        </svg>
        {{ auth.loading ? 'Entrando...' : 'Entrar' }}
      </button>

      <p class="text-center text-sm text-slate-600">
        ¿No tienes cuenta?
        <NuxtLink class="font-semibold text-teal-700 hover:text-teal-900 hover:underline" to="/register">
          Regístrate
        </NuxtLink>
      </p>
    </form>
  </AuthShell>
</template>

<script setup lang="ts">
const auth = useAuthStore()
const route = useRoute()

const form = reactive({
  email: '',
  password: ''
})

const showPassword = ref(false)
const localError = ref('')

onMounted(() => {
  auth.error = ''
})

async function submit() {
  localError.value = !form.email.includes('@') || !form.password
    ? 'Escribe tu correo y tu contraseña.'
    : ''
  if (localError.value) return

  try {
    await auth.login(form)
  } catch {
    return
  }

  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  await navigateTo(redirect.startsWith('/') ? redirect : auth.homePath)
}
</script>
