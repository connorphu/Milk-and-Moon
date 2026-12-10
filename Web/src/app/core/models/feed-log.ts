import { BaseBabyLog, BaseLogRequest, BaseLogResponse } from './base-log'

export type FeedType = 'breast' | 'bottle'

export interface FeedLogRequest extends BaseLogRequest {
  bottleSize: number
  feedType: FeedType
  breastSide: string[]
  milkType: string[]
  milkConsumed: number
  endTime: string | null
}

export interface FeedLogResponse extends FeedLogRequest, BaseLogResponse, BaseBabyLog {
  trackerType: 'feed'
}
