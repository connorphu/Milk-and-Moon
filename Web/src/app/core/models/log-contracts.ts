import { HttpErrorResponse } from '@angular/common/http'
import { DiaperLogRequest, DiaperLogResponse } from './diaper-log'
import { FeedLogRequest, FeedLogResponse } from './feed-log'
import { PumpLogRequest, PumpLogResponse } from './pump-log'
import { SleepLogRequest, SleepLogResponse } from './sleep-log'

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

type LogRequest = FeedLogRequest | DiaperLogRequest | SleepLogRequest | PumpLogRequest

export type TrackInput = DistributiveOmit<LogRequest, 'timezone'>

export type LogResponse = FeedLogResponse | DiaperLogResponse | SleepLogResponse | PumpLogResponse

export type ApiResult<T> = { result: 'ok'; data: T } | { result: 'error'; error: HttpErrorResponse }

export type LogsResult = ApiResult<LogResponse[]> | { result: 'loading' }
