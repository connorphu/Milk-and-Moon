import { Component, computed, inject, signal, viewChild, viewChildren } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { form, FormField, required } from '@angular/forms/signals'
import { MatButtonModule } from '@angular/material/button'
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips'
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatInputModule } from '@angular/material/input'
import { MatStepper, MatStepperModule } from '@angular/material/stepper'
import { NgxMatTimepickerComponent, NgxMatTimepickerToggleComponent } from 'ngx-mat-timepicker'
import { MatSliderModule } from '@angular/material/slider'
import { MatIconModule } from '@angular/material/icon'
import { TemplateName } from '../../../../shared/directives/template-name'
import { PumpLogRequest } from '../../../../core/models/pump-log'
import { TrackerService } from '../../../../core/services/tracker'
import {
  INVALID_TIME_MESSAGE,
  QuickNote,
  currentTime,
  toIsoTime,
  TrackerStep,
  validTime
} from '../../tracker.model'

type PumpFormModel = Omit<PumpLogRequest, 'startTime' | 'endTime' | 'timezone'> & {
  startTime: string
  endTime: string
}

function emptyPump(): PumpFormModel {
  return {
    startTime: '',
    endTime: '',
    leftAmount: 0,
    rightAmount: 0,
    notes: ''
  }
}

@Component({
  selector: 'app-pump-tracker-dialog',
  imports: [
    NgTemplateOutlet,
    TemplateName,
    FormField,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatDialogModule,
    MatStepperModule,
    MatChipsModule,
    NgxMatTimepickerComponent,
    NgxMatTimepickerToggleComponent,
    MatSliderModule,
    MatIconModule
  ],
  templateUrl: './pump-tracker-dialog.html',
  styleUrl: './pump-tracker-dialog.css'
})
export class PumpTrackerDialog {
  private trackerService = inject(TrackerService)

  private readonly dialogRef = inject(MatDialogRef<PumpTrackerDialog>)
  private readonly allTemplateRefs = viewChildren(TemplateName)
  private readonly pumpStepper = viewChild.required<MatStepper>('stepper')

  // step order matters
  private readonly steps: TrackerStep[] = [{ name: 'time' }, { name: 'amount' }, { name: 'notes' }]

  private readonly pumpModel = signal<PumpFormModel>(emptyPump())

  protected readonly quickNotes: QuickNote[] = [
    { description: 'Painful' },
    { description: 'Low amount' },
    { description: 'High amount' }
  ]
  protected pumpForm = form(this.pumpModel, (p) => {
    required(p.startTime, { message: 'Start time is required' })
    validTime(p.startTime)
    validTime(p.endTime)
  })
  protected allSteps = computed(() => {
    const templates = this.allTemplateRefs()
    return this.steps.map((step) => ({
      ...step,
      templateRef: templates.find((template) => template.templateName() === step.name)?.templateRef
    }))
  })

  protected readonly invalidTimeMessage = INVALID_TIME_MESSAGE
  protected readonly defaultTime = currentTime()
  protected readonly saveError = computed(() => {
    const error = this.pumpForm().errorSummary()[0]
    return error && (error.message ?? this.invalidTimeMessage)
  })

  goBack() {
    this.pumpStepper().previous()
  }

  goForward() {
    this.pumpStepper().next()
  }

  onQuickNotesChange(event: MatChipListboxChange) {
    if (!event.value.length) {
      this.pumpForm.notes().value.set('')
      return
    }

    const quickNotes: string[] = event.value
    if (quickNotes) {
      this.pumpForm.notes().value.set(
        quickNotes.reduce((finalNote, currentNote) => {
          return finalNote.concat(`, ${currentNote}`)
        })
      )
    }
  }

  onSave() {
    const { startTime, ...rest } = this.pumpModel()
    if (this.pumpForm().invalid() || !startTime) return

    this.trackerService
      .track('pump', {
        ...rest,
        startTime: toIsoTime(startTime),
        endTime: toIsoTime(rest.endTime)
      })
      .subscribe(
        (res) => {
          if (res.result === 'ok') this.dialogRef.close()
        }
        // TODO: add toasts?
      )
  }
}
