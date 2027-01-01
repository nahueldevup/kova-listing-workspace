import { Card, Input, Switch, TextArea } from '@heroui/react'
import { useState } from 'react'
import { IconPlus, IconTag } from '../../components/icons'
import {
  CONDITION_OPTIONS,
  digitsOnly,
  formatDigits,
  type SheetDraft,
  SIZE_OPTIONS,
} from './copyGeneration'

function TagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('')

  const commit = () => {
    const value = text.replace(/,/g, '').trim()
    if (value && !tags.includes(value)) {
      onChange([...tags, value])
    }
    setText('')
  }

  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface-secondary px-2 py-1.5 focus-within:border-accent focus-within:bg-surface">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[11.5px] font-medium text-foreground"
        >
          {tag}
          <button
            type="button"
            aria-label={`Quitar etiqueta ${tag}`}
            className="flex size-3.5 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
            onClick={() => onChange(tags.filter((item) => item !== tag))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        aria-label="Agregar etiqueta de búsqueda"
        className="min-w-24 flex-1 bg-transparent px-1 text-[12.5px] outline-none placeholder:text-muted"
        placeholder="Agregar etiqueta…"
        value={text}
        onChange={(event) => {
          const value = event.target.value
          if (value.includes(',')) {
            const parts = value.split(',')
            const additions = parts
              .slice(0, -1)
              .map((part) => part.trim())
              .filter((part) => part && !tags.includes(part))
            if (additions.length > 0) onChange([...tags, ...additions])
            setText(parts[parts.length - 1] ?? '')
            return
          }
          setText(value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
          }
          if (event.key === 'Backspace' && !text && tags.length > 0) {
            onChange(tags.slice(0, -1))
          }
        }}
        onBlur={commit}
      />
    </div>
  )
}

function ToggleChip({
  active,
  onClick,
  children,
  label,
}: {
  active: boolean
  onClick: () => void
  children: string
  label?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? 'border-accent bg-accent text-accent-foreground'
          : 'border-border bg-surface-secondary text-muted hover:border-foreground/30 hover:text-foreground'
      }`}
    >
      {children}
    </button>
  )
}

export function BaseSheetCard({
  draft,
  onChange,
}: {
  draft: SheetDraft
  onChange: (patch: Partial<SheetDraft>) => void
}) {
  const [addingSize, setAddingSize] = useState(false)
  const [customSize, setCustomSize] = useState('')

  const sortSizes = (list: string[]) =>
    [...list].sort((a, b) => {
      const na = Number(a)
      const nb = Number(b)
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb
      return a.localeCompare(b)
    })

  const toggleSize = (size: string) => {
    const next = draft.sizes.includes(size)
      ? draft.sizes.filter((item) => item !== size)
      : [...draft.sizes, size]
    onChange({ sizes: sortSizes(next) })
  }

  const commitCustomSize = () => {
    const cleaned = customSize.trim()
    if (cleaned && !draft.sizes.includes(cleaned)) {
      onChange({ sizes: sortSizes([...draft.sizes, cleaned]) })
    }
    setCustomSize('')
    setAddingSize(false)
  }

  const customSizes = draft.sizes.filter(
    (size) => !(SIZE_OPTIONS as readonly string[]).includes(size),
  )

  return (
    <Card className="gap-4 border border-border bg-surface p-5 shadow-xs">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-surface-secondary text-muted">
          <IconTag className="size-4" />
        </span>
        <h3 className="text-[15px] font-bold tracking-tight">Ficha base del producto</h3>
        <div className="ml-auto">
          <Switch
            size="sm"
            isSelected={draft.useSizes}
            aria-label="Usar talles"
            onChange={(selected) => onChange({ useSizes: selected })}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <span className="text-xs font-semibold text-muted">Usar talles</span>
            </Switch.Content>
          </Switch>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1.4fr_0.85fr_0.75fr]">
        <div className="flex flex-col gap-1">
          <label htmlFor="sheet-name" className="text-xs font-semibold text-foreground">
            Nombre / modelo
          </label>
          <Input
            id="sheet-name"
            placeholder="Ej.: Adidas Samba OG"
            value={draft.name}
            maxLength={200}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="sheet-color"
            className="flex items-center justify-between text-xs font-semibold text-foreground"
          >
            Color
            <span className="text-[11px] font-medium text-muted">opcional</span>
          </label>
          <Input
            id="sheet-color"
            placeholder="Ej.: Blanco / Negro"
            value={draft.color}
            maxLength={120}
            onChange={(event) => onChange({ color: event.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="sheet-price" className="text-xs font-semibold text-foreground">
            Precio base
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-bold text-muted">
              $
            </span>
            <Input
              id="sheet-price"
              inputMode="numeric"
              placeholder="145.000"
              className="w-full pl-6 font-bold"
              value={formatDigits(draft.basePrice)}
              onChange={(event) => onChange({ basePrice: digitsOnly(event.target.value) })}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-foreground">Condición</span>
          <div className="flex flex-wrap gap-1.5">
            {CONDITION_OPTIONS.map((option) => (
              <ToggleChip
                key={option}
                active={draft.condition === option}
                onClick={() => onChange({ condition: option })}
              >
                {option}
              </ToggleChip>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between text-xs font-semibold text-foreground">
            Etiquetas de búsqueda
            <span className="text-[11px] font-medium text-muted">Enter o coma</span>
          </span>
          <TagInput tags={draft.tags} onChange={(tags) => onChange({ tags })} />
        </div>
      </div>

      {draft.useSizes ? (
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between text-xs font-semibold text-foreground">
            Talles disponibles
            <span className="text-[11px] font-medium text-muted">solo informativo · sin stock</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {SIZE_OPTIONS.map((size) => (
              <ToggleChip
                key={size}
                active={draft.sizes.includes(size)}
                label={`Talle ${size}`}
                onClick={() => toggleSize(size)}
              >
                {size}
              </ToggleChip>
            ))}
            {customSizes.map((size) => (
              <ToggleChip
                key={size}
                active
                label={`Talle ${size}`}
                onClick={() => toggleSize(size)}
              >
                {size}
              </ToggleChip>
            ))}
            {addingSize ? (
              <input
                aria-label="Nuevo talle personalizado"
                placeholder="Ej.: 45, XL"
                className="h-7 w-20 rounded-lg border border-accent bg-surface px-2 text-xs font-semibold outline-none"
                value={customSize}
                maxLength={20}
                onChange={(event) => setCustomSize(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    commitCustomSize()
                  }
                  if (event.key === 'Escape') {
                    setCustomSize('')
                    setAddingSize(false)
                  }
                }}
                onBlur={commitCustomSize}
              />
            ) : (
              <button
                type="button"
                aria-label="Agregar talle personalizado"
                onClick={() => setAddingSize(true)}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-border bg-surface-secondary px-2 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
              >
                <IconPlus className="size-3" />
              </button>
            )}
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <label htmlFor="sheet-description" className="text-xs font-semibold text-foreground">
          Detalles / descripción base
        </label>
        <TextArea
          id="sheet-description"
          rows={3}
          placeholder="Materiales, qué incluye, punto de encuentro o detalles clave…"
          value={draft.description}
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </div>
    </Card>
  )
}
