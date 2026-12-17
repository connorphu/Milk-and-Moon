import {
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
  viewChildren
} from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { form, FormField, required } from '@angular/forms/signals'
import { MatButtonModule } from '@angular/material/button'
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips'
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatInputModule } from '@angular/material/input'
import { MatStepper, MatStepperModule } from '@angular/material/stepper'
import { NgxMatTimepickerComponent, NgxMatTimepickerToggleComponent } from 'ngx-mat-timepicker'
import { MatIconModule } from '@angular/material/icon'
import { MatRadioModule } from '@angular/material/radio'
import { TemplateName } from '../../../../shared/directives/template-name'
import { SleepLogRequest } from '../../../../core/models/sleep-log'
import { TrackerService } from '../../../../core/services/tracker'
import { BabyService } from '../../../../core/services/baby'
import {
  INVALID_TIME_MESSAGE,
  QuickNote,
  currentTime,
  toIsoTime,
  TrackerStep,
  validTime
} from '../../tracker.model'

type SleepFormModel = Omit<SleepLogRequest, 'startTime' | 'endTime' | 'timezone'> & {
  startTime: string
  endTime: string
}

function emptySleep(): SleepFormModel {
  return {
    startTime: '',
    endTime: '',
    location: null,
    wakeReasons: [],
    notes: ''
  }
}

@Component({
  selector: 'app-sleep-tracker-dialog',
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
    MatIconModule,
    MatRadioModule
  ],
  templateUrl: './sleep-tracker-dialog.html',
  styleUrl: './sleep-tracker-dialog.css'
})
export class SleepTrackerDialog {
  private trackerService = inject(TrackerService)
  private babyService = inject(BabyService)

  private readonly dialogRef = inject(MatDialogRef<SleepTrackerDialog>)
  private readonly allTemplateRefs = viewChildren(TemplateName)
  private readonly sleepStepper = viewChild.required<MatStepper>('stepper')

  // step order matters
  private readonly steps: TrackerStep[] = [
    { name: 'time' },
    { name: 'location' },
    { name: 'wakeReason' },
    { name: 'notes' }
  ]

  private readonly sleepModel = signal<SleepFormModel>(emptySleep())

  protected readonly quickNotes: QuickNote[] = [
    { description: 'Frequent wakes' },
    { description: 'Slept all night' }
  ]
  protected sleepForm = form(this.sleepModel, (p) => {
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
  protected readonly babies = this.babyService.babies
  protected readonly hasMultipleBabies = computed(() => this.babies().length > 1)
  protected readonly selectedBabyId = linkedSignal(() =>
    this.babies().length === 1 ? this.babies()[0].id : undefined
  )
  protected readonly invalidTimeMessage = INVALID_TIME_MESSAGE
  protected readonly defaultTime = currentTime()
  protected readonly saveError = computed(() => {
    if (!this.selectedBabyId()) {
      return this.hasMultipleBabies() ? 'Select a baby' : 'No baby found to log for'
    }
    const error = this.sleepForm().errorSummary()[0]
    return error && (error.message ?? this.invalidTimeMessage)
  })

  goBack() {
    this.sleepStepper().previous()
  }

  goForward() {
    this.sleepStepper().next()
  }

  onLocationChange(event: MatChipListboxChange) {
    this.sleepForm.location().value.set(event.value ?? null)
  }

  onQuickNotesChange(event: MatChipListboxChange) {
    if (!event.value.length) {
      this.sleepForm.notes().value.set('')
      return
    }

    const quickNotes: string[] = event.value
    if (quickNotes) {
      this.sleepForm.notes().value.set(
        quickNotes.reduce((finalNote, currentNote) => {
          return finalNote.concat(`, ${currentNote}`)
        })
      )
    }
  }

  onSave() {
    const babyId = this.selectedBabyId()
    const { startTime, ...rest } = this.sleepModel()
    if (this.sleepForm().invalid() || !babyId || !startTime) return

    this.trackerService
      .track(
        'sleep',
        {
          ...rest,
          startTime: toIsoTime(startTime),
          endTime: toIsoTime(rest.endTime)
        },
        babyId
      )
      .subscribe(
        (res) => {
          if (res.result === 'ok') this.dialogRef.close()
        }
        // TODO: add toasts?
      )
  }
}
