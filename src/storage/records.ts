export interface GameRecords {
  bestFloorSolo: number;
  bestFloorCoop: number;
  totalRuns: number;
  muted: boolean;
  forceTouch: boolean;
  playerName: string;
}

const STORAGE_KEY = 'rogue2d_records_v1';

const DEFAULT_RECORDS: GameRecords = {
  bestFloorSolo: 0,
  bestFloorCoop: 0,
  totalRuns: 0,
  muted: false,
  forceTouch: false,
  playerName: 'ぼうけんしゃ'
};

export function loadRecords(): GameRecords {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    return { ...DEFAULT_RECORDS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(records: GameRecords): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage errors
  }
}

export function recordRunResult(floor: number, isCoop: boolean): { isNewRecord: boolean; records: GameRecords } {
  const rec = loadRecords();
  rec.totalRuns += 1;
  let isNewRecord = false;
  if (isCoop) {
    if (floor > rec.bestFloorCoop) {
      rec.bestFloorCoop = floor;
      isNewRecord = true;
    }
  } else {
    if (floor > rec.bestFloorSolo) {
      rec.bestFloorSolo = floor;
      isNewRecord = true;
    }
  }
  saveRecords(rec);
  return { isNewRecord, records: rec };
}
