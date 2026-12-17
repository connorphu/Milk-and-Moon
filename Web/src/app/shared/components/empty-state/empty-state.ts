import { Component, input } from '@angular/core'
import { NgOptimizedImage } from '@angular/common'

@Component({
  selector: 'app-empty-state',
  imports: [NgOptimizedImage],
  templateUrl: './empty-state.html',
  styleUrl: './empty-state.css'
})
export class EmptyState {
  public message = input.required<string>()
  public imageSize = input<number>(160)
}
