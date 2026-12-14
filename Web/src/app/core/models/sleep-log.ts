import { BaseBabyLog, BaseLogRequest, BaseLogResponse } from './base-log'

export type SleepLocation = 'bassinet' | 'crib' | 'contactNap' | 'stroller' | 'car' | 'other'

export interface SleepLogRequest extends BaseLogRequest {
  location: SleepLocation | null
  wakeReasons: string[]
  endTime: string | null
}

export interface SleepLogResponse extends SleepLogRequest, BaseLogResponse, BaseBabyLog {
  trackerType: 'sleep'
}
