<template>
  <span
    class="grid shrink-0 place-items-center rounded-[0.7rem] bg-teal-600 text-white shadow-sm"
    :class="size === 'lg' ? 'size-12' : 'size-9'"
    aria-hidden="true"
  >
    <svg :class="size === 'lg' ? 'size-7' : 'size-5'" viewBox="0 0 32 32" fill="none">
      <path
        d="M6 8h20v5a3 3 0 0 0 0 6v5H6v-5a3 3 0 0 0 0-6z"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <path d="M12.5 16h7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
    </svg>
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: 'md' | 'lg' }>(), { size: 'md' })
</script>
