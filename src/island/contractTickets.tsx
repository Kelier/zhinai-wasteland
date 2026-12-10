import { CONTRACT_DRILLS } from '../threats/encounter';
import { useId } from 'react';
import { CONTRACTS } from '../blessings/ledger';
import type { Grade } from '../rules';

const CONTRACT_GRADES = { assist: '轻松', normal: '标准', pressure: '高压' } as const;
const CONTRACT_ORDER: readonly Grade[] = ['assist', 'normal', 'pressure'];

interface ContractTicketsProps {
  title: string;
  grade: Grade;
  onChange: (grade: Grade) => void;
  balance?: number;
}

/** 三张远征票共用游戏的实际赏金表，单选组保留方向键、空格和读屏操作。 */
export function ContractTickets({ title, grade, onChange, balance = 0 }: ContractTicketsProps) {
  const groupId = useId();
  return <div className="contract-book" role="radiogroup" aria-labelledby={groupId}>
    <div className="contract-heading">
      <strong id={groupId}>{title}</strong>
      <i aria-hidden="true"/>
      {balance > 0 && <span className="contract-wallet" aria-label={`余额 ${balance} DogsCoke`}>{balance} DogsCoke</span>}
    </div>
    <div className="contract-strip">
      {CONTRACT_ORDER.map(id => {
        const contract = CONTRACTS[id];
        return <label key={id} className="contract-ticket" data-grade={id}>
          <input type="radio" name={groupId} value={id} checked={grade === id}
            aria-label={`${contract.name}，${CONTRACT_GRADES[id]}，赏金 ×${contract.income}`} onChange={() => onChange(id)}/>
          <span className="ticket-face" aria-hidden="true">
            <span className="ticket-plate"><i className="ticket-check"/></span>
            <span className="ticket-caption">
              <span className="ticket-name"><b>{contract.name}</b><small>{CONTRACT_GRADES[id]}</small></span>
              <span className="ticket-bounty"><small>赏金</small><b>×{contract.income}</b></span>
            </span>
          </span>
        </label>;
      })}
    </div>
    <span className="contract-drill">{CONTRACT_DRILLS[grade]}</span>
  </div>;
}
