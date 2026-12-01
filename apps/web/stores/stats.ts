import { defineStore } from 'pinia'
import type { TodayStats } from '~/types/api'

export const useStatsStore = defineStore('stats', () => {
  const todayStats = ref<TodayStats | null>(null)
  const loading = ref(false)
  const error = ref('')

  async function fetchTodayStats(serviceId = '') {
    const api = useApi()
    loading.value = true
    error.value = ''

    try {
      todayStats.value = await api.request<TodayStats>('/stats/today', {
        query: { serviceId: serviceId || undefined },
        auth: true
      })
    } catch (unknownError) {
      error.value = unknownError instanceof Error ? unknownError.message : 'No se pudieron cargar los indicadores'
    } finally {
      loading.value = false
    }
  }

  return {
    todayStats,
    loading,
    error,
    fetchTodayStats
  }
})
