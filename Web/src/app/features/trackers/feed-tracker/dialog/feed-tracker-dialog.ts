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
import { form, FormField, required, validate } from '@angular/forms/signals'
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatInputModule } from '@angular/material/input'
import { MatSliderModule } from '@angular/material/slider'
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips'
import { NgxMatTimepickerComponent, NgxMatTimepickerToggleComponent } from 'ngx-mat-timepicker'
import { MatStepper, MatStepperModule } from '@angular/material/stepper'
import { MatButtonModule } from '@angular/material/button'
import { MatIconModule } from '@angular/material/icon'
import { MatRadioModule } from '@angular/material/radio'
import { TemplateName } from '../../../../shared/directives/template-name'
import { FeedLogRequest, FeedType } from '../../../../core/models/feed-log'
import { TrackerService } from '../../../../core/services/tracker'
import {
  INVALID_TIME_MESSAGE,
  QuickNote,
  currentTime,
  toIsoTime,
  TrackerStep,
  validTime
} from '../../tracker.model'
import { BabyService } from '../../../../core/services/baby'

type FeedFormModel = Omit<FeedLogRequest, 'feedType' | 'startTime' | 'endTime' | 'timezone'> & {
  feedType: FeedType | null
  startTime: string
  endTime: string
}

function emptyFeed(): FeedFormModel {
  return {
    feedType: null,
    bottleSize: 0,
    breastSide: [],
    milkType: [],
    milkConsumed: 0,
    startTime: '',
    endTime: '',
    notes: ''
  }
}

@Component({
  selector: 'app-feed-form-dialog',
  imports: [
    TemplateName,
    NgTemplateOutlet,
    MatDialogModule,
    MatInputModule,
    MatFormFieldModule,
    FormField,
    MatStepperModule,
    MatSliderModule,
    MatChipsModule,
    NgxMatTimepickerComponent,
    NgxMatTimepickerToggleComponent,
    MatButtonModule,
    MatIconModule,
    MatRadioModule
  ],
  templateUrl: './feed-tracker-dialog.html',
  styleUrl: './feed-tracker-dialog.css'
})
export class FeedTrackerDialog {
  private trackerService = inject(TrackerService)
  private babyService = inject(BabyService)

  private readonly dialogRef = inject(MatDialogRef<FeedTrackerDialog>)
  private readonly allTemplateRefs = viewChildren(TemplateName)
  private readonly feedStepper = viewChild.required<MatStepper>('stepper')

  // step order matters
  private readonly stepsByFeedType: Record<FeedType, TrackerStep[]> = {
    breast: [{ name: 'time' }, { name: 'breastSide' }, { name: 'notes' }],
    bottle: [
      { name: 'bottleSize' },
      { name: 'milkType' },
      { name: 'time' },
      { name: 'milkConsumed' },
      { name: 'notes' }
    ]
  }

  private readonly feedModel = signal<FeedFormModel>(emptyFeed())

  protected readonly quickNotes: QuickNote[] = [
    { description: 'Fast feed' },
    { description: 'Slow feed' },
    { description: 'Spit up' },
    { description: 'No latch/refusal' }
  ]
  protected feedForm = form(this.feedModel, (p) => {
    required(p.feedType, { message: 'Select a feeding type' })
    required(p.startTime, { message: 'Start time is required' })
    validTime(p.startTime)
    validTime(p.endTime)
    validate(p.bottleSize, ({ value, valueOf }) =>
      valueOf(p.feedType) === 'bottle' && value() <= 0
        ? { kind: 'bottleSize', message: 'Bottle size must be more than 0 oz' }
        : undefined
    )
    validate(p.milkConsumed, ({ value, valueOf }) =>
      value() > valueOf(p.bottleSize)
        ? { kind: 'milkConsumed', message: 'Milk consumed cannot be more than the bottle size' }
        : undefined
    )
  })
  protected allSteps = computed(() => {
    const feedType = this.feedForm.feedType().value()
    const templates = this.allTemplateRefs()
    const steps = feedType ? this.stepsByFeedType[feedType] : []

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
    const error = this.feedForm().errorSummary()[0]
    return error && (error.message ?? this.invalidTimeMessage)
  })

  goBack() {
    this.feedStepper().previous()
  }

  goForward() {
    this.feedStepper().next()
  }

  onFeedTypeChange(event: MatChipListboxChange) {
    this.feedModel.update(({ startTime, endTime, notes }) => ({
      ...emptyFeed(),
      feedType: event.value ?? null,
      startTime,
      endTime,
      notes
    }))
  }

  onQuickNotesChange(event: MatChipListboxChange) {
    if (!event.value.length) {
      this.feedForm.notes().value.set('')
      return
    }

    const quickNotes: string[] = event.value
    if (quickNotes) {
      this.feedForm.notes().value.set(
        quickNotes.reduce((finalNote, currentNote) => {
          return finalNote.concat(`, ${currentNote}`)
        })
      )
    }
  }

  onSave() {
    const babyId = this.selectedBabyId()
    const { feedType, startTime, ...rest } = this.feedModel()
    if (this.feedForm().invalid() || !babyId || !feedType || !startTime) return

    this.trackerService
      .track(
        'feed',
        {
          ...rest,
          feedType,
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
