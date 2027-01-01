import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { createPublication } from './api'
import { DEFAULT_CONDITION } from './labels'

export function useCreateDraftPublication() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: () =>
      createPublication({
        name: '',
        condition: DEFAULT_CONDITION,
        use_sizes: false,
      }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['publications'] })
      await navigate({ to: '/publicaciones/$id', params: { id: String(created.id) } })
    },
  })
}
