import { TemplateRef } from '@angular/core'
import { SchemaPath, validate } from '@angular/forms/signals'
import { DateTime } from 'luxon'

export interface TrackerStep {
  name: string
  templateRef?: TemplateRef<unknown>
}

export interface QuickNote {
  description: string
}

export const INVALID_TIME_MESSAGE = 'Enter a valid time'

export function toIsoTime(time: string): string
export function toIsoTime(time: string | null): string | null
export function toIsoTime(time: string | null): string | null {
  if (!time) return null
  return DateTime.fromFormat(time, 'h:mm a', { locale: 'en-US' }).toUTC().toISO()
}

export function currentTime(): string {
  return DateTime.now().toFormat('h:mm a', { locale: 'en-US' })
}

export function validTime(path: SchemaPath<string | null>) {
  validate(path, ({ value }) =>
    value() && !toIsoTime(value()) ? { kind: 'time', message: INVALID_TIME_MESSAGE } : undefined
  )
}
