import { Alert } from '@heroui/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { IconChevronLeft } from '../../components/icons'
import { LoadingCard, QueryErrorAlert } from '../../components/QueryFeedback'
import { listSellers } from '../../features/commercial/api'
import { deletePublication, getPublication } from '../../features/publications/api'
import { PublicationEditor } from '../../features/publications/PublicationEditor'

export const Route = createFileRoute('/publicaciones/$id')({
  head: () => ({
    meta: [
      { title: 'Editor de publicación · Kova Manager' },
      {
        name: 'description',
        content: 'Editor de publicación. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:title', content: 'Editor de publicación · Kova Manager' },
      {
        property: 'og:description',
        content: 'Editor de publicación. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: PublicationDetailPage,
})

function PublicationDetailPage() {
  const { id } = Route.useParams()
  const publicationId = Number(id)
  const isValidId = Number.isInteger(publicationId) && publicationId > 0
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const publicationQuery = useQuery({
    queryKey: ['publications', publicationId],
    queryFn: () => getPublication(publicationId),
    enabled: isValidId,
  })
  const sellersQuery = useQuery({
    queryKey: ['sellers', { includeInactive: true }],
    queryFn: () => listSellers(true),
    enabled: isValidId,
  })

  const deleteMutation = useMutation({
    mutationFn: () => deletePublication(publicationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['publications'] })
      await navigate({ to: '/' })
    },
  })

  if (!isValidId) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to="/"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <IconChevronLeft className="size-4" />
          Publicaciones
        </Link>
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Publicación inválida</Alert.Title>
            <Alert.Description>El identificador de la publicación no es válido.</Alert.Description>
          </Alert.Content>
        </Alert>
      </div>
    )
  }

  if (publicationQuery.isPending) {
    return <LoadingCard label="Cargando publicación…" />
  }

  if (publicationQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to="/"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <IconChevronLeft className="size-4" />
          Publicaciones
        </Link>
        <QueryErrorAlert title="No se pudo cargar la publicación" error={publicationQuery.error} />
      </div>
    )
  }

  return (
    <PublicationEditor
      publication={publicationQuery.data}
      sellers={sellersQuery.data ?? []}
      isDeleting={deleteMutation.isPending}
      deleteError={deleteMutation.error}
      onDelete={() => void deleteMutation.mutateAsync().catch(() => undefined)}
      onChanged={async () => {
        await queryClient.invalidateQueries({ queryKey: ['publications'] })
      }}
    />
  )
}
