import { useEffect, useId, useRef } from 'react';
import { ART_FILTERS, type ArtFilter, type FilterPreset } from '../native/artFilters';
import './artFilterPanel.css';

const PRESETS = Object.keys(ART_FILTERS) as FilterPreset[];

interface FilterPanelProps {
  value: ArtFilter;
  change: (filter: ArtFilter) => void;
  compare: boolean;
  setCompare: (enabled: boolean) => void;
  close: () => void;
}

/** 用同一帧实景比较滤镜，面板关闭后恢复全幅显示。 */
export function ArtFilterPanel({value, change, compare, setCompare, close}: FilterPanelProps) {
  const group = useId();
  const selection = useRef<HTMLInputElement>(null);
  const active = value.preset !== 'original';
  useEffect(() => { selection.current?.focus({preventScroll: true}); }, []);
  return <div className="artfilter-veil">
    {compare && active && <div className="artfilter-divider" aria-hidden="true"><span>原画</span><span>{ART_FILTERS[value.preset].name}</span></div>}
    <section className="artfilter-panel" role="dialog" aria-modal="true" aria-label="画面滤镜">
      <header><h2>画面滤镜</h2>
        <button type="button" aria-pressed={compare && active} disabled={!active} onClick={() => setCompare(!compare)}>左右对照</button>
        <button type="button" className="artfilter-done" onClick={close}>完成</button>
      </header>
      <div className="artfilter-stocks" role="radiogroup" aria-label="滤镜色卡">
        {PRESETS.map(preset => <label key={preset}>
          <input type="radio" name={group} value={preset} aria-label={ART_FILTERS[preset].name}
            ref={value.preset === preset ? selection : undefined} checked={value.preset === preset}
            onChange={() => change({...value, preset})}/>
          <span className="artfilter-stock">
            <span className="artfilter-swatches" aria-hidden="true">{ART_FILTERS[preset].colors.map(color => <i key={color} style={{backgroundColor: color}}/>)}</span>
            {ART_FILTERS[preset].name}
          </span>
        </label>)}
      </div>
      <footer><span>{ART_FILTERS[value.preset].detail}</span>
        <label>强度<input aria-label="滤镜强度" type="range" min={0} max={100} step={1}
          disabled={!active} value={value.strength} aria-valuetext={value.strength+'%'}
          onChange={event => change({...value, strength: event.currentTarget.valueAsNumber})}/>
          <output>{active ? value.strength+'%' : '—'}</output></label>
      </footer>
    </section>
  </div>;
}
