import type {SleepLogEntry} from './sleepLog'
type Summary={count:number;average:number|null;spread:number|null;rested:number}
export function weeklyCoach(logs:SleepLogEntry[],today:string):{
  week:Summary;previous:Summary;target:number;personal:boolean;trainingDays:number;delta:number|null;tip:string
}
