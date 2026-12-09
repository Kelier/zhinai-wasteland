import { useId } from 'react';
import { PLAY_VIEWS, type PlayView } from './playView';

interface DialStop<T extends number | string> {
  value: T;
  label: string;
  detail?: string;
}

export const VIEW_STOPS: readonly DialStop<PlayView>[] = (Object.keys(PLAY_VIEWS) as PlayView[]).map(value => ({
  value,
  label: PLAY_VIEWS[value].label,
  detail: `${PLAY_VIEWS[value].elevation}°`,
}));
export const PIXEL_STOPS = [360, 480, 640, 800, 960].map(value => ({ value, label: String(value) }));
export const PALETTE_STOPS = [{ value: 0, label: '潮汐夜色' }, { value: 1, label: '冰海' }, { value: 2, label: '余火' }];

/** 调频机的每个档位使用真实单选输入，方向键在同一排刻度间换档。 */
export function TuningStrip<T extends number | string>({ title, stops, value, onChange }: {
  title: string; stops: readonly DialStop<T>[]; value: T; onChange: (next: T) => void;
}) {
  const groupId = useId();
  return <div className="tuning-strip" role="radiogroup" aria-labelledby={groupId}>
    <strong id={groupId}>{title}</strong>
    <div className="tuning-stops">
      {stops.map(stop => <label className="tuning-stop" key={stop.value}>
        <input type="radio" name={groupId} value={stop.value} checked={stop.value === value} onChange={() => onChange(stop.value)}/>
        <span>{stop.label}{stop.detail && <small>{stop.detail}</small>}</span>
      </label>)}
    </div>
  </div>;
}
