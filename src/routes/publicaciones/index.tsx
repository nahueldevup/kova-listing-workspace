import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/publicaciones/')({
  head: () => ({
    meta: [
      { title: 'Publicaciones · Kova Manager' },
      {
        name: 'description',
        content: 'Publicaciones. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:title', content: 'Publicaciones · Kova Manager' },
      {
        property: 'og:description',
        content: 'Publicaciones. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: '/' })
  },
  component: () => null,
})
