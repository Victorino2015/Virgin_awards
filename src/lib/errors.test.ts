import { describe, expect, it } from 'vitest'
import { errorMessage } from './errors'

describe('errorMessage', () => {
  it.each([
    [{ message: 'Invalid login credentials' }, 'Usuario o contraseña incorrectos.'],
    [{ message: 'Database error saving new user' }, 'Usuario o código de invitación no válidos.'],
    [new TypeError('Failed to fetch'), 'No hay conexión con el servidor.'],
    [{ code: '23505', message: 'duplicate key value' }, 'Ya existe un elemento con ese nombre.'],
    [
      { code: '42501', message: 'permission denied for table votes' },
      'No tienes permiso para hacer esto.',
    ],
    [
      { code: '42501', message: 'Solo el admin puede cambiar la fase' },
      'Solo el admin puede cambiar la fase',
    ],
    [{ code: 'P0001', message: 'No puedes votarte a ti mismo' }, 'No puedes votarte a ti mismo'],
    [null, 'Ha ocurrido un error inesperado.'],
  ])('traduce %o', (error, expected) => {
    expect(errorMessage(error)).toBe(expected)
  })
})
