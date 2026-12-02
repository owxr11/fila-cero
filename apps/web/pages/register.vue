<template>
  <AuthShell
    eyebrow="Cuenta nueva"
    title="Crear cuenta"
    subtitle="Las cuentas nuevas tienen rol de visitante. Un administrador puede cambiarlo después."
    quote="Sigue tu turno desde el celular, sin estar parado en la fila."
    quote-note="El tiempo estimado se calcula con las atenciones más recientes."
  >
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <label class="block">
        <span class="text-sm font-medium text-slate-700">Nombre</span>
        <input
          v-model="form.name"
          class="focus-ring mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5"
          autocomplete="name"
          minlength="2"
          placeholder="Tu nombre"
          required
          type="text"
        >
      </label>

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
            autocomplete="new-password"
            minlength="8"
            required
            :type="showPassword ? 'text' : 'password'"
            aria-describedby="password-hint"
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
        <span id="password-hint" class="mt-1.5 flex items-center gap-2 text-xs" :class="form.password.length >= 8 ? 'text-teal-700' : 'text-slate-500'">
          <span class="h-1 w-16 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <span class="block h-full rounded-full bg-teal-500 transition-all" :style="{ width: `${Math.min(form.password.length / 8, 1) * 100}%` }" />
          </span>
          Mínimo 8 caracteres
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
        {{ auth.loading ? 'Creando cuenta...' : 'Crear cuenta' }}
      </button>

      <p class="text-center text-sm text-slate-600">
        ¿Ya tienes cuenta?
        <NuxtLink class="font-semibold text-teal-700 hover:text-teal-900 hover:underline" to="/login">
          Inicia sesión
        </NuxtLink>
      </p>
    </form>
  </AuthShell>
</template>

<script setup lang="ts">
const auth = useAuthStore()

const form = reactive({
  name: '',
  email: '',
  password: ''
})

const showPassword = ref(false)
const localError = ref('')

onMounted(() => {
  auth.error = ''
})

async function submit() {
  if (form.name.trim().length < 2) {
    localError.value = 'Escribe tu nombre (mínimo 2 letras).'
  } else if (!form.email.includes('@')) {
    localError.value = 'Escribe un correo válido.'
  } else if (form.password.length < 8) {
    localError.value = 'La contraseña debe tener al menos 8 caracteres.'
  } else {
    localError.value = ''
  }
  if (localError.value) return

  try {
    await auth.register(form)
  } catch {
    return
  }

  await navigateTo('/')
}
</script>
