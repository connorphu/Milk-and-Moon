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
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog'
import { MatStepper, MatStepperModule } from '@angular/material/stepper'
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatButtonModule } from '@angular/material/button'
import { MatIconModule } from '@angular/material/icon'
import { NgxMatTimepickerComponent, NgxMatTimepickerToggleComponent } from 'ngx-mat-timepicker'
import { MatInputModule } from '@angular/material/input'
import { MatRadioModule } from '@angular/material/radio'
import { TemplateName } from '../../../../shared/directives/template-name'
import { DiaperLogRequest, DiaperType } from '../../../../core/models/diaper-log'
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

type DiaperFormModel = Omit<DiaperLogRequest, 'diaperType' | 'startTime' | 'timezone'> & {
  diaperType: DiaperType | null
  startTime: string
}

function emptyDiaper(): DiaperFormModel {
  return {
    diaperType: null,
    peeColor: null,
    stoolColor: [],
    stoolTexture: [],
    rash: null,
    rashLocation: [],
    startTime: '',
    notes: ''
  }
}

@Component({
  selector: 'app-diaper-tracker-dialog',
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
  templateUrl: './diaper-tracker-dialog.html',
  styleUrl: './diaper-tracker-dialog.css'
})
export class DiaperTrackerDialog {
  private trackerService = inject(TrackerService)
  private babyService = inject(BabyService)

  private readonly dialogRef = inject(MatDialogRef<DiaperTrackerDialog>)
  private readonly allTemplateRefs = viewChildren(TemplateName)
  private readonly diaperStepper = viewChild.required<MatStepper>('stepper')

  // step order matters
  // stoolColor/stoolTexture templates are commented out in the HTML for now, so poopy has no extra steps
  private readonly stepsByDiaperType: Record<DiaperType, TrackerStep[]> = {
    wet: [{ name: 'peeColor' }],
    poopy: [],
    both: [{ name: 'peeColor' }]
  }

  private readonly diaperModel = signal<DiaperFormModel>(emptyDiaper())

  protected readonly quickNotes: QuickNote[] = [
    { description: 'Weird smell' },
    { description: 'Weird mark/bruise' },
    { description: 'Bleeding' }
  ]
  protected diaperForm = form(this.diaperModel, (p) => {
    required(p.diaperType, { message: 'Select a diaper content type' })
    required(p.startTime, { message: 'Time is required' })
    validTime(p.startTime)
  })
  protected allSteps = computed(() => {
    const diaperType = this.diaperForm.diaperType().value()
    const hasRash = !!this.diaperForm.rash().value()
    const templates = this.allTemplateRefs()
    if (!diaperType) return []

    const steps: TrackerStep[] = [
      ...this.stepsByDiaperType[diaperType],
      { name: 'rash' },
      ...(hasRash ? [{ name: 'rashLocation' }] : []),
      { name: 'startTime' },
      { name: 'notes' }
    ]

    return steps.map((step) => ({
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
    const error = this.diaperForm().errorSummary()[0]
    return error && (error.message ?? this.invalidTimeMessage)
  })

  goBack() {
    this.diaperStepper().previous()
  }

  goForward() {
    this.diaperStepper().next()
  }

  onDiaperTypeChange(event: MatChipListboxChange) {
    this.diaperModel.update(({ rash, rashLocation, startTime, notes }) => ({
      ...emptyDiaper(),
      diaperType: event.value ?? null,
      rash,
      rashLocation,
      startTime,
      notes
    }))
  }

  onPeeColorChange(event: MatChipListboxChange) {
    this.diaperForm.peeColor().value.set(event.value ?? null)
  }

  onRashChange(event: MatChipListboxChange) {
    // "None" chip has value "", which we store as null
    const rash: string | null = event.value || null
    this.diaperModel.update((model) => ({
      ...model,
      rash,
      rashLocation: rash ? model.rashLocation : []
    }))
  }

  onQuickNotesChange(event: MatChipListboxChange) {
    if (!event.value.length) {
      this.diaperForm.notes().value.set('')
      return
    }

    const quickNotes: string[] = event.value
    if (quickNotes) {
      this.diaperForm.notes().value.set(
        quickNotes.reduce((finalNote, currentNote) => {
          return finalNote.concat(`, ${currentNote}`)
        })
      )
    }
  }

  onSave() {
    const babyId = this.selectedBabyId()
    const { diaperType, startTime, ...rest } = this.diaperModel()
    if (this.diaperForm().invalid() || !babyId || !diaperType || !startTime) return

    this.trackerService
      .track('diaper', { ...rest, diaperType, startTime: toIsoTime(startTime) }, babyId)
      .subscribe(
        (res) => {
          if (res.result === 'ok') this.dialogRef.close()
        }
        // TODO: add toasts?
      )
  }
}
