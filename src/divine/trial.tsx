import { ProofStrip } from './proofStrip';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointer } from 'react';
import { Plate } from './plates';
import { availablePacts, BRANCHES, CARD_COUNT, entry, NUMERALS, PACTS, PATRONS, TIERS } from './pool';
import { Trial } from './simulation';
import { Stage } from './stage';
import { Ink } from './effects';
import { screenMovement } from '../native';
import './trial.css';

const grades = [1, 2, 3, 4, 5] as const;
/** 将神系专色映射到纸张、印墨和高光。 */
function colors(g: number): CSSProperties {
  const p = PATRONS[g];
  return { '--ink': p.ink, '--glint': p.light, '--shade': p.shadow } as CSSProperties;
}
/** 逐阶切换具体机制；六个签柜展示主神独立的印版和路线。 */
export function DivineTrial({ returnToGame }: { returnToGame?: () => void }) {
  const [god, pick] = useState(0),
    [branch, choose] = useState(0),
    [tier, level] = useState(1),
    [pact, pair] = useState(0);
  const [run, play] = useState<Trial | null>(null),
    [quiet, setQuiet] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const patron = PATRONS[god],
    item = entry(god, branch, tier, pact);
  /** 清空上一个签柜的索引，避免跨神错误组合。 */
  function select(g: number): void {
    pick(g);
    choose(0);
    level(1);
    pair(availablePacts(g)[0]);
  }
  /** 独立试印卷使用局内存储，结束时回到本次选定的印版。 */
  function begin(proof: boolean): void {
    const g = new Trial();
    g.start(god, branch, proof);
    if (proof) g.pact = pact;
    play(g);
  }
  if (run) return <Arena game={run} exit={() => play(null)} quiet={quiet} setQuiet={setQuiet} />;
  return (
    <main className="divine library" style={colors(god)}>
      <div className="vault-sheet">
        <header className="vault-head">
          <div>
            <div className="vault-imprint">
              <i />
              只奶：蛙去何从　／　神谕邮局
            </div>
            <h1>神临签谱</h1>
          </div>
          <div className="vault-count">
            <strong>{CARD_COUNT}</strong>
            <span>
              枚契印
              <br />
              六神联署
            </span>
          </div>
        </header>
        <nav className="god-rail" aria-label="选择主神">
          {PATRONS.map((g, i) => (
            <button key={g.name} style={colors(i)} aria-pressed={i === god} onClick={() => select(i)}>
              <Plate god={i} />
              <span>
                <b>{g.name}</b>
                <small>{g.domain}</small>
              </span>
            </button>
          ))}
        </nav>
        <div className="vault-spread">
          <section key={god} className="div-portrait">
            <div className="print-registration">
              <span>SIXDOG　／　神像原版</span>
              <i>0{god + 1} / 06</i>
            </div>
            <Plate large god={god} tier={tier} branch={branch} />
            <div className="portrait-caption">
              <div>
                <small>主神 · {patron.domain}</small>
                <h2>{patron.name}</h2>
              </div>
              <Plate god={god} />
            </div>
          </section>
          <section className="div-typeset">
            <div className="typeset-top">
              <h2>选一路赐术</h2>
              <span>每路三阶 · 可结双神签</span>
            </div>
            <div className="branch-rail">
              {BRANCHES.slice(god * 4, god * 4 + 4).map((b, i) => (
                <button
                  key={b.pattern}
                  aria-pressed={branch === i}
                  onClick={() => {
                    choose(i);
                    level(1);
                  }}
                >
                  {b.name}
                </button>
              ))}
            </div>
            <div className="tier-rail" aria-label="预览品阶">
              {grades.map((t) => (
                <button key={t} aria-pressed={tier === t} onClick={() => level(t)}>
                  <b>{NUMERALS[t - 1]}</b>
                  <span>{TIERS[t - 1]}</span>
                </button>
              ))}
            </div>
            <div className="ink-copy" aria-live="polite">
              <small>
                {TIERS[tier - 1]}　／　
                {tier === 4 ? '双神联署' : tier === 5 ? '全场裁决' : BRANCHES[god * 4 + branch].name + '线'}
              </small>
              <h3>{item.name}</h3>
              <p>{item.text}</p>
              {tier === 4 && (
                <div className="pact-list">
                  {availablePacts(god).map((id) => (
                    <button key={id} aria-pressed={pact === id} onClick={() => pair(id)}>
                      {PACTS[id].name}
                    </button>
                  ))}
                </div>
              )}
              <ProofStrip god={god} branch={branch} tier={tier} pact={pact} quiet={quiet} />
            </div>
            <div className="vault-actions">
              <button className="ink-primary" onClick={() => begin(false)}>
                签印入场 <b>↗</b>
              </button>
              <button className="ink-secondary" onClick={() => begin(true)}>
                Ⅴ　满阶试印
              </button>
            </div>
          </section>
        </div>
        <footer className="vault-foot">
          <span>试印月台　·　清场升阶，五轮成卷</span>
          <div>
            {returnToGame && <button onClick={returnToGame}>返回远征</button>}
            <button aria-pressed={quiet} onClick={() => setQuiet(!quiet)}>
              减闪 {quiet ? '开' : '关'}
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}

const BLOCK_KEYS = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyJ',
  'KeyK',
  'KeyE',
  'KeyQ',
  'KeyR',
  'ShiftLeft',
  'ShiftRight',
]);
/** 实机键鼠与触控共用固定步进，升级页暂停全部敌我时钟。 */
function Arena({
  game: g,
  exit,
  quiet,
  setQuiet,
}: {
  game: Trial;
  exit: () => void;
  quiet: boolean;
  setQuiet: (on: boolean) => void;
}) {
  const scene = useRef<HTMLCanvasElement>(null),
    ink = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Stage | null>(null),
    held = useRef(new Set<string>()),
    taps = useRef(new Set<string>()),
    pointer = useRef<{ x: number; y: number } | null>(null);
  const joystick = useRef({ x: 0, y: 0 }),
    paused = useRef(false),
    quietRef = useRef(quiet);
  quietRef.current = quiet;
  const [pause, setPause] = useState(false),
    [error, setError] = useState(''),
    [, redraw] = useState(0),
    [pickPact, selectPact] = useState(g.pact);
  const [loaded, setLoaded] = useState(false),
    [sound, setSound] = useState(false);
  const patron = PATRONS[g.god],
    current = entry(g.god, g.branch, g.tier, g.pact),
    next = entry(g.god, g.branch, Math.min(5, g.tier + 1), pickPact);
  /** 暂停时清除粘连输入。 */
  function flip(v: boolean): void {
    paused.current = v;
    held.current.clear();
    taps.current.clear();
    joystick.current = { x: 0, y: 0 };
    setPause(v);
  }
  useEffect(() => {
    if (!scene.current || !ink.current) return;
    let s: Stage;
    try {
      s = new Stage(scene.current, g);
    } catch (e) {
      setError(String(e));
      return;
    }
    engine.current = s;
    const overlay = new Ink(ink.current, s.camera);
    const resize = () => {
      s.resize();
      overlay.resize();
    };
    resize();
    window.addEventListener('resize', resize);
    let frame = 0,
      last = performance.now(),
      acc = 0,
      lastUI = 0;
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space'))
        return;
      if (e.code === 'Escape' && !e.repeat && g.phase === 'fight') {
        e.preventDefault();
        flip(!paused.current);
        return;
      }
      if (paused.current || g.phase !== 'fight') return;
      s.sound();
      setSound(true);
      if (BLOCK_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) taps.current.add(e.code);
      held.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => held.current.delete(e.code);
    const blur = () => {
      if (g.phase === 'fight') flip(true);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    const animate = (t: number) => {
      frame = requestAnimationFrame(animate);
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      if (g.phase === 'fight' && !paused.current) {
        acc += dt;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          const m = screenMovement(held.current, s.camera.heading),
            joy = joystick.current,
            ax = joy.x,
            az = joy.y,
            cos = Math.cos(s.camera.heading),
            sin = Math.sin(s.camera.heading);
          let dx = m.x + ax * cos + az * sin,
            dz = m.z - ax * sin + az * cos;
          const norm = Math.max(1, Math.hypot(dx, dz));
          dx /= norm;
          dz /= norm;
          const h = held.current,
            p = taps.current;
          // 键盘普攻锁定近敌，按住鼠标开火时保留手动准星。
          const autoAim = (h.has('KeyJ') || p.has('KeyJ')) && !h.has('Mouse0');
          const aim = autoAim ? null : pointer.current;
          g.update(1 / 60, {
            dx,
            dz,
            aim: aim ? s.aim(aim.x, aim.y) : null,
            fire: h.has('KeyJ') || p.has('KeyJ') || h.has('Mouse0'),
            cast: h.has('KeyE') || p.has('KeyE'),
            blade: h.has('KeyK') || p.has('KeyK') || h.has('Mouse2'),
            dash: p.has('KeyQ') || p.has('ShiftLeft') || p.has('ShiftRight') || p.has('Space'),
            seal: p.has('KeyR'),
          });
          p.clear();
          if (g.inputSound) s.score.cue(g.inputSound);
          if (g.clock === g.finale) s.score.signal(g.god, 2);
        }
        s.score.update(true, g.tier === 5);
        s.draw(quietRef.current);
        overlay.draw(g, quietRef.current);
      } else acc = 0;
      if (t - lastUI > 80) {
        lastUI = t;
        redraw((n) => n + 1);
      }
    };
    s.draw(quietRef.current);
    overlay.draw(g, quietRef.current);
    setLoaded(true);
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      engine.current = null;
      s.dispose();
    };
  }, [g]);
  /** 鼠标将准星投向场地，触屏技能键保留自动瞄准。 */
  function aim(e: ReactPointer<HTMLCanvasElement>): void {
    if (e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    pointer.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }
  /** 手柄式摇杆归一化；指针捕获容许拇指移出面板。 */
  function steer(e: ReactPointer<HTMLDivElement>): void {
    const r = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / (r.width * 0.4),
      y = (e.clientY - r.top - r.height / 2) / (r.height * 0.4);
    const n = Math.max(1, Math.hypot(x, y));
    joystick.current = { x: x / n, y: y / n };
  }
  const controls = [
    ['J', '普攻'],
    ['K', '近战'],
    ['Q', '闪避'],
    ['E', current.name],
    ...(g.tier === 5 ? [['R', '神临']] : []),
  ];
  const warden = g.foes.find((f) => f.elite);
  const warning = warden && g.enemyScores.get(warden.id)?.name;
  const full = g.clock - g.finale >= 0 && g.clock - g.finale < 1.24;
  return (
    <main className="divine arena" style={colors(g.god)}>
      <canvas
        className="trial-screen"
        ref={scene}
        aria-label="神谕邮局试印场"
        onPointerMove={aim}
        onPointerLeave={() => {
          pointer.current = null;
        }}
        onPointerDown={(e) => {
          engine.current?.sound();
          setSound(true);
          aim(e);
          if (e.pointerType === 'touch') {
            pointer.current = null;
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current.add('Mouse' + e.button);
        }}
        onPointerUp={(e) => held.current.delete('Mouse' + e.button)}
        onLostPointerCapture={() => {
          held.current.delete('Mouse0');
          held.current.delete('Mouse2');
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <canvas className="trial-ink" ref={ink} aria-hidden="true" />
      <header className="arena-head">
        <div className="arena-seal">
          <Plate god={g.god} />
          <div>
            <small>
              {patron.name}　·　{TIERS[g.tier - 1]}
            </small>
            <b>{current.name}</b>
          </div>
        </div>
        <div className="stage-counter">
          <b>{NUMERALS[g.tier - 1]}</b>
          <span>
            {warning ? (
              <strong className="warden-call">{warning}</strong>
            ) : (
              '试印月台　' + g.foes.length + ' 敌'
            )}
          </span>
        </div>
        <button className="arena-pause" onClick={() => flip(!pause)} aria-label="暂停试印">
          Ⅱ
        </button>
      </header>
      {full && (
        <div className="verdict-caption" aria-live="polite">
          <small>Ⅴ　神　临</small>
          <strong>{patron.ultimate}</strong>
        </div>
      )}
      <div className="arena-foot">
        <div className="trial-vital">
          <span>
            奶蛙 B-07　<b>{Math.ceil(g.hp)}</b> {g.shield > 0 ? '＋' + Math.ceil(g.shield) + ' 盾' : ''}
          </span>
          <i>
            <em style={{ width: g.hp + '%' }} />
          </i>
        </div>
        <div className="trial-controls" aria-label="试印操作">
          {controls.map(([key, label]) => (
            <button
              key={key}
              title={key + ' ' + label}
              disabled={g.phase !== 'fight' || pause || (key === 'R' && g.charge < 100)}
              onPointerDown={(e) => {
                e.preventDefault();
                engine.current?.sound();
                setSound(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                held.current.add('Key' + key);
                taps.current.add('Key' + key);
              }}
              onLostPointerCapture={() => held.current.delete('Key' + key)}
              onPointerUp={() => held.current.delete('Key' + key)}
              onClick={(e) => {
                if (e.detail === 0) taps.current.add('Key' + key);
              }}
            >
              <kbd>{key}</kbd>
              <span>
                {key === 'E' && g.castWait > 0.04
                  ? g.castWait.toFixed(1) + 's'
                  : key === 'R'
                    ? Math.round(g.charge) + '%'
                    : label}
              </span>
            </button>
          ))}
        </div>
        <button
          className="trial-audio"
          onClick={() => {
            engine.current?.sound();
            setSound(true);
          }}
          disabled={sound}
        >
          {sound ? '音轨已接通' : '接通音轨'}
        </button>
      </div>
      <div
        className="trial-stick"
        aria-label="移动摇杆"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          steer(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) steer(e);
        }}
        onLostPointerCapture={() => {
          joystick.current = { x: 0, y: 0 };
        }}
      >
        <i />
      </div>
      {loaded && g.phase === 'fight' && !pause && g.clock < 4.6 && (
        <div className="trial-hint">
          WASD 移动　·　J 自动瞄准　·　E 施术{g.tier === 5 ? '　·　R 发动神临' : ''}
        </div>
      )}
      {(!loaded || error || pause || g.phase !== 'fight') && (
        <div className="trial-veil">
          <section className="trial-dialog" role="dialog" aria-modal="true">
            {!loaded || error ? (
              <>
                <h2>{error ? '试印台未启动' : '正在装版'}</h2>
                <p>{error ? '浏览器需要启用 WebGL2。' : '正在将实体模型和像素材质装入显存。'}</p>
                <button className="ink-secondary" onClick={exit}>
                  返回签谱
                </button>
              </>
            ) : g.phase === 'upgrade' ? (
              <>
                <small className="div-eyebrow">清场回执　／　获授新印</small>
                <h2>
                  {NUMERALS[g.tier - 1]} <i>→</i> {NUMERALS[g.tier]}　{TIERS[g.tier]}
                </h2>
                <div className="proof-compare">
                  {[g.tier, g.tier + 1].map((t) => (
                    <div key={t}>
                      <small>
                        {NUMERALS[t - 1]}　{TIERS[t - 1]}
                      </small>
                      <ProofStrip
                        god={g.god}
                        branch={g.branch}
                        tier={t}
                        pact={t === 4 ? pickPact : g.pact}
                        quiet={quiet}
                      />
                    </div>
                  ))}
                </div>
                <h3>{next.name}</h3>
                <p>{next.text}</p>
                {g.tier === 3 && (
                  <div className="pact-list">
                    {availablePacts(g.god).map((id) => (
                      <button key={id} aria-pressed={pickPact === id} onClick={() => selectPact(id)}>
                        {PACTS[id].name}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  className="ink-primary"
                  onClick={() => {
                    g.promote(pickPact);
                    held.current.clear();
                    taps.current.clear();
                    redraw((n) => n + 1);
                  }}
                >
                  签收并进入下一轮　↗
                </button>
              </>
            ) : g.phase === 'won' || g.phase === 'lost' ? (
              <>
                <small className="div-eyebrow">神谕邮局　／　试印回执</small>
                <h2>{g.phase === 'won' ? '五阶封卷' : '印版破损'}</h2>
                <Plate large god={g.god} tier={g.tier} />
                <p>
                  {patron.name}　·　{current.name}
                  <br />
                  击倒 {g.kills}　／　处决 {g.executions}
                </p>
                <button className="ink-primary" onClick={exit}>
                  重选神印　↻
                </button>
              </>
            ) : (
              <>
                <h2>暂停试印</h2>
                <p>WASD 移动，鼠标瞄准。J 射击、K 近战、Q 闪避、E 施术。满阶时按 R 裁决。</p>
                <button className="ink-primary" onClick={() => flip(false)}>
                  继续行动
                </button>
                <button className="ink-secondary" onClick={() => setQuiet(!quiet)}>
                  减闪 {quiet ? '开' : '关'}
                </button>
                <button className="ink-secondary" onClick={exit}>
                  返回签谱
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
