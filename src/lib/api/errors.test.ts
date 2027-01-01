import { describe, expect, it } from 'vitest'
import { extractApiErrorMessage } from './errors'

describe('API error presentation', () => {
  it('does not expose an HTML hosting response as a backend error', () => {
    expect(extractApiErrorMessage('<!DOCTYPE html><html>Internal page</html>', 'fallback')).toBe(
      'La API no está disponible en este entorno. Verificá la conexión con el servidor de Kova.',
    )
  })
  it('preserves API validation details', () => {
    expect(
      extractApiErrorMessage(
        { detail: [{ loc: ['body', 'price'], msg: 'Invalid price' }] },
        'fallback',
      ),
    ).toBe('price: Invalid price')
  })
})
