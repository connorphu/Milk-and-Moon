import { TemplateRef } from '@angular/core'

export interface TrackerStep {
  name: string
  templateRef?: TemplateRef<unknown>
}

export interface QuickNote {
  description: string
}

export const INVALID_TIME_MESSAGE = 'Enter a valid time'
