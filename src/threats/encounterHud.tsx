import {useContext} from 'react';
import {FieldPreferences} from '../ui/fieldGuide';
import { CONTRACTS, type Run } from '../blessings/ledger';
import { THREAT_CLASSES, THREAT_LABELS, type ThreatClass } from './encounter';
import './encounter.css';

/** 将当前契约、现场敌阶和可主动领取的签折进任务仪表的一行。 */
export function EncounterHud({run, enemies, open}: {run: Run | null; enemies: readonly ThreatClass[]; open: () => void}) {
  const {labels}=useContext(FieldPreferences);
  if (!run||!labels&&(enemies.length>0||!run.hand.length)) return null;
  return <div className="encounter-ribbon" aria-label="战区威胁">
    <span className="contract-grade hud-extra" data-grade={run.grade}>{CONTRACTS[run.grade].name}</span>
    {THREAT_CLASSES.map(role => {
      const count = enemies.filter(enemy => enemy === role).length;
      return count > 0 && <span key={role} className="threat-count hud-extra" data-rank={role}>{THREAT_LABELS[role]} ×{count}</span>;
    })}
    {enemies.length === 0 && run.hand.length > 0 && <button type="button" aria-label="拆开待签" onClick={open} title="拆开待签 · B">
      <span aria-hidden="true">✉</span> {run.queue.length} <kbd className="hud-extra">B</kbd>
    </button>}
  </div>;
}
