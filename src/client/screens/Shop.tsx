import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { GameMeta } from '../../shared/types.ts';
import { RULESET_NAMES } from '../../shared/types.ts';
import { buzz, MENU, playMusic, sfx } from '../audio.ts';
import { GAMES, loadClient, loadPreview } from '../kit.ts';
import { prefs } from '../prefs.ts';
import { BUNDLES, buyBundle, buyGame, eur, PACKS, PAYMENTS, purchase, pz, quote, RATES, split, wallet, WEEK_MAX, weekLeft, type Bundle, type Pack, type PayId, type Receipt } from '../puks.ts';
import { Btn, Icon, IconBtn } from '../ui.tsx';

export const useWallet = () => { useSyncExternalStore(wallet.subscribe, wallet.version); return wallet; };
export const Puk = ({ n, size = 22 }: { n?: number; size?: number }) => <span className="puk" style={{ ['--p' as string]: `${size}px` }}><i><b>P</b></i>{n !== undefined && <span>{n.toLocaleString('es-ES')}</span>}</span>;
export const PukPill = ({ onClick }: { onClick(): void }) => { const w = useWallet(); return <button type="button" className="pukpill" aria-label={`Tienda. Tienes ${w.puks} Puks`} onClick={() => { sfx('coin'); onClick(); }}><Puk n={w.puks} /></button>; };
const media = (id: string, ext: string) => `/media/${id}.${ext}`;
export const Thumb = ({ id }: { id: string }) => <img src={media(id, 'webp')} alt="" loading="lazy" draggable={false} />;

/** Clip mudo en bucle para la ficha grande. Con gráficos ligeros o ahorro de datos, solo la foto. */
export function Clip({ id }: { id: string }) {
  const v = useRef<HTMLVideoElement>(null), still = prefs.quality === 'baja' || (navigator as any).connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => { v.current?.play().catch(() => {}); }, [id]);
  return still ? <Thumb id={id} /> : <video ref={v} key={id} src={media(id, 'mp4')} poster={media(id, 'webp')} muted loop playsInline autoPlay preload="metadata" />;
}

/** Tráiler: la partida grabada, rótulos al ritmo de los cortes y la música del propio juego. */
export function Trailer({ g, onClose }: { g: GameMeta; onClose(): void }) {
  const v = useRef<HTMLVideoElement>(null), [beat, setBeat] = useState(-1), [end, setEnd] = useState(false), lines = g.trailer ?? [g.tagline];
  useEffect(() => { let off = false; loadClient(g.id).then((f) => { if (!off) { const q = f(); playMusic(q.music ?? q.theme ?? null); }; }); return () => { off = true; playMusic(MENU); }; }, [g.id]);
  const play = () => { setEnd(false); setBeat(-1); const e = v.current!; e.currentTime = 0; e.play().catch(() => setEnd(true)); };
  const time = () => { const b = Math.min(lines.length - 1, Math.floor((v.current!.currentTime / Math.max(1, v.current!.duration)) * lines.length)); if (b !== beat) { setBeat(b); sfx(b ? 'spike' : 'bloom', { vol: 0.6 }); buzz(15); } };
  return (
    <div className="trailer" role="dialog" aria-label={`Tráiler de ${g.name}`} style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg }}>
      <div className="trailer-box"><video ref={v} src={media(g.id, 'mp4')} poster={media(g.id, 'webp')} muted playsInline autoPlay onTimeUpdate={time} onEnded={() => { setEnd(true); sfx('go'); }} />
        {!end && beat >= 0 && <p key={beat} className="trailer-line"><span>{lines[beat]}</span></p>}
        {end && <div className="trailer-end"><i className="ros" /><h2>{g.name}</h2><p>{g.tagline}</p></div>}</div>
      <div className="row">{end && <Btn cls="hot" onClick={play}>Otra vez</Btn>}<Btn cls="line" onClick={onClose}>Cerrar</Btn></div>
    </div>);
}

/** Portada pequeña: foto de la partida, título y estado. */
const Cover = ({ g, state, onClick }: { g: GameMeta; state: 'chosen' | 'open' | 'locked' | 'nofit'; onClick(): void }) => (
  <button type="button" className={`tile ${state}`} style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg }} aria-label={`${g.name}${state === 'chosen' ? ', elegido' : state === 'locked' ? `, cuesta ${g.price} Puks` : ''}`} onClick={onClick}>
    <Thumb id={g.id} /><strong>{g.name}</strong>{state === 'locked' && <span className="lock"><Puk n={g.price} size={17} /></span>}{state === 'chosen' && <span className="lock ok">Elegido</span>}
  </button>);

/** Opción del juego (canción): se escucha y se elige. */
function Options({ g, value, onSet }: { g: GameMeta; value?: string; onSet?(v: string | null): void }) {
  const [live, setLive] = useState(''), stop = useRef<(() => void) | null>(null), turn = useRef(0);
  const off = () => { turn.current++; stop.current?.(); stop.current = null; setLive(''); };
  useEffect(() => () => { turn.current++; if (stop.current) { stop.current(); playMusic(MENU); } }, []);
  const hear = (id: string) => { const same = live === id; off(); if (same) return playMusic(MENU); const me = turn.current; setLive(id); loadPreview(g.id).then((f) => { if (me === turn.current && f) stop.current = f(id); }); };
  return (<><h3>{g.option!.label}</h3><div className="songs">
    {onSet && <button type="button" className="song any" aria-pressed={value === undefined} onClick={() => { sfx('toggle'); onSet(null); }}><i className="ros" /><span><strong>Al azar</strong><small>Una distinta cada vez</small></span></button>}
    {g.option!.values.map((v) => <div key={v.id} className={`song ${value === v.id ? 'on' : ''}`}><button type="button" className="hear" aria-label={`${live === v.id ? 'Parar' : 'Escuchar'} ${v.name}`} onClick={() => hear(v.id)}>{live === v.id ? <span className="eq"><i /><i /><i /></span> : <svg viewBox="0 0 24 24" aria-hidden><path d="M8 5l12 7-12 7z" fill="currentColor" /></svg>}</button><button type="button" className="name" aria-pressed={value === v.id} onClick={() => { if (!onSet) return hear(v.id); sfx('toggle'); onSet(v.id); if (live !== v.id) hear(v.id); }}><strong>{v.name}</strong><small>{v.text}</small></button>{value === v.id && <b>Elegida</b>}</div>)}
  </div></>);
}

/** Ficha de un juego: el clip arranca solo; debajo, cómo se juega. */
export function Detail({ g, chosen, host, open, fits, option, onOption, onPick, onShop, onClose }: { option?: string; onOption?(v: string | null): void; g: GameMeta; chosen: boolean; host: boolean; open: boolean; fits: boolean; onPick?(id: string): void; onShop(): void; onClose(): void }) {
  const w = useWallet(), [film, setFilm] = useState(false), [sure, setSure] = useState(false), mine = w.has(g.id), short = (g.price ?? 0) - w.puks, pack = BUNDLES.find((b) => b.id !== 'todo' && b.games.includes(g.id));
  const buy = () => { if (short > 0) return onShop(); if (!sure) { sfx('tap'); return setSure(true); } if (buyGame(g.id)) { sfx('win'); sfx('coin'); buzz([40, 40, 120]); } };
  return createPortal(
    <div className="sheet detail" role="dialog" aria-label={g.name} style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg, ['--dk' as string]: g.theme.fg === '#ffffff' ? '#250e62' : g.theme.fg }}>
      <div className="det-pic"><Clip id={g.id} /><button type="button" className="det-x" aria-label="Cerrar" onClick={() => { sfx('back'); onClose(); }}>{Icon.close}</button><button type="button" className="hero-play" onClick={() => { sfx('tap'); setFilm(true); }}><svg viewBox="0 0 24 24" aria-hidden><path d="M8 5l12 7-12 7z" fill="currentColor" /></svg>Tráiler</button></div>
      <div className="det-txt">
        <h2>{g.name}</h2><p className="det-tag">{g.tagline}</p>
        <p className="det-meta"><span>{g.minPlayers > 1 ? `De ${g.minPlayers} a 8` : 'De 1 a 8'}</span><span>{g.duration < 120 ? `${g.duration} s` : `${g.duration / 60} min`.replace('.', ',')}</span><span>{g.price ? <Puk n={g.price} size={18} /> : 'Gratis'}</span></p>
        {g.option && <Options g={g} value={option} onSet={onOption} />}
        <h3>Cómo se juega</h3>
        <ol className="det-how">{g.controls.map((c, i) => <li key={i}>{Icon[c.gesture]}<span>{c.text}</span></li>)}</ol>
        <h3>Qué hay que hacer</h3>
        <dl className="det-goal">{g.rulesets.map((r) => <div key={r}><dt>{RULESET_NAMES[r]}</dt><dd>{g.goal[r]}</dd></div>)}</dl>
        {!mine && pack && <p className="det-pack">Sale más barato en el paquete {pack.name}, en la tienda.</p>}
      </div>
      <div className="det-dock">
        {!mine ? <>{open && <p>Lo pone el anfitrión: hoy puedes jugar</p>}<button type="button" className="buy" onClick={buy}>{short > 0 ? <>Te faltan <Puk n={short} size={20} /></> : sure ? <>Confirmar <Puk n={g.price} size={20} /></> : <>Comprar <Puk n={g.price} size={20} /></>}</button></>
          : !onPick ? <p>Ya es tuyo</p> : chosen ? <p>Es el juego elegido</p> : !fits ? <p>No se juega en el modo elegido</p> : !open ? <p>Tú lo tienes, pero hace falta que lo tenga el anfitrión</p> : host ? <button type="button" className="buy" onClick={() => { sfx('lock'); buzz(30); onPick(g.id); onClose(); }}>Jugar a este</button> : <p>Lo elige el anfitrión</p>}
      </div>
      {film && createPortal(<Trailer g={g} onClose={() => setFilm(false)} />, document.querySelector('.stage')!)}
    </div>, document.querySelector('.stage')!);
}

/** Galería de la sala: portadas pequeñas; al tocar una se abre su ficha. */
export function Gallery({ current, host, unlocked, fits, options, onOption, onPick, onShop }: { options: Record<string, string>; onOption(id: string, v: string | null): void; current: string | null; host: boolean; unlocked: string[]; fits(g: GameMeta): boolean; onPick(id: string | null): void; onShop(): void }) {
  const [view, setView] = useState<GameMeta | null>(null), ready = GAMES.filter((g) => unlocked.includes(g.id)).sort((a, b) => +fits(b) - +fits(a)), rest = GAMES.filter((g) => !unlocked.includes(g.id)).sort((a, b) => a.price! - b.price!);
  const see = (g: GameMeta) => { sfx('tap'); setView(g); };
  const now = GAMES.find((g) => g.id === current);
  return (<>
    {now?.option && <button type="button" className="nowopt" onClick={() => see(now)}><span>{now.option.label}</span><strong>{now.option.values.find((v) => v.id === options[now.id])?.name ?? 'Al azar'}</strong><em>Cambiar</em></button>}
    <div className="shelf" aria-label="Juegos listos">
      <button type="button" aria-pressed={!current} disabled={!host} className={`tile luck ${current ? '' : 'chosen'}`} onClick={() => { sfx('tap'); onPick(null); }}><i className="ros" /><strong>Al azar</strong></button>
      {ready.map((g) => <Cover key={g.id} g={g} state={current === g.id ? 'chosen' : fits(g) ? 'open' : 'nofit'} onClick={() => see(g)} />)}
    </div>
    {rest.length > 0 && <><div className="row between shelf-head"><span className="lab">Por conseguir</span><button type="button" className="tolink" onClick={() => { sfx('tap'); onShop(); }}>Ver paquetes</button></div><div className="shelf">{rest.map((g) => <Cover key={g.id} g={g} state="locked" onClick={() => see(g)} />)}</div></>}
    {view && <Detail g={view} chosen={current === view.id} host={host} open={unlocked.includes(view.id)} fits={fits(view)} option={options[view.id]} onOption={host && unlocked.includes(view.id) ? (v) => onOption(view.id, v) : undefined} onPick={onPick} onShop={() => { setView(null); onShop(); }} onClose={() => setView(null)} />}
  </>);
}

/** Pago simulado: resumen, el gesto de cada forma de pago y justificante. */
function Checkout({ pack, onClose }: { pack: Pack; onClose(): void }) {
  const [how, setHow] = useState<PayId>('euros'), [step, setStep] = useState<'elegir' | 'pagar' | 'hecho'>('elegir'), [left, setLeft] = useState(60), [bill, setBill] = useState<Receipt | null>(null), [busy, setBusy] = useState(false), rest = weekLeft(), coins = how !== 'euros', { base, iva } = split(pack.cents), total = coins ? pz(pack.pz) : eur(pack.cents);
  useEffect(() => { if (step !== 'pagar' || how !== 'tap') return; setLeft(60); const i = setInterval(() => setLeft((v) => { if (v <= 1) { setStep('elegir'); sfx('back'); return 60; } return v - 1; }), 1000); return () => clearInterval(i); }, [step, how]);
  const pay = () => { if (busy) return; setBusy(true); sfx('lock'); buzz([30, 40, 30]); setTimeout(() => { const r = purchase(pack.id, how); setBusy(false); if (!r) return setStep('elegir'); setBill(r); setStep('hecho'); sfx('coin'); sfx('win'); buzz([40, 40, 140]); }, 900); };
  return (
    <div className="sheet pay" role="dialog" aria-label="Pago simulado"><div>
      <div className="row between"><h2>{step === 'hecho' ? 'Hecho' : pack.name}</h2><IconBtn icon={Icon.close} label="Cerrar" onClick={onClose} /></div>
      <p className="fake">Pago simulado: no se cobra nada ni se pide ningún dato.</p>
      {step === 'elegir' && <>
        <div className="paylist" role="radiogroup" aria-label="Forma de pago">{PAYMENTS.map((p) => { const off = p.id !== 'euros' && rest <= 0; return <button type="button" role="radio" key={p.id} aria-checked={how === p.id} disabled={off} onClick={() => { sfx('toggle'); setHow(p.id); }}><i className={`pm pm-${p.id}`} aria-hidden>{p.id === 'euros' ? '€' : p.id === 'tap' ? 'Pz' : 'B'}</i><span><strong>{p.name}</strong><small>{off ? 'Has llegado al máximo de esta semana' : p.text}</small></span><b>{p.id === 'euros' ? eur(pack.cents) : pz(pack.pz)}</b></button>; })}</div>
        <dl className="facts bill"><div><dt>Recibes</dt><dd><Puk n={pack.puks} size={18} /></dd></div>{!coins && <><div><dt>Base</dt><dd>{eur(base)}</dd></div><div><dt>IVA 21 %</dt><dd>{eur(iva)}</dd></div></>}<div className="sum"><dt>Total</dt><dd>{total}</dd></div></dl>
        <p className="code-sub">Con Placetas se pueden hacer {WEEK_MAX} compras a la semana. {rest > 0 ? `Te ${rest === 1 ? 'queda 1' : `quedan ${rest}`} hasta el domingo.` : 'El lunes vuelves a tener.'}</p>
        <Btn cls="hot" onClick={() => setStep('pagar')}>Seguir</Btn></>}
      {step === 'pagar' && <div className="payact">
        {how === 'tap' ? <><div className={`tap ${busy ? 'ok' : ''}`}><i /><i /><i /><span className="tapcard"><b>Pz</b></span></div><h3>{pz(pack.pz)}</h3><p>Acerca tu tarjeta Placeta Tap a la parte trasera del móvil. Quedan {left} s.</p><Btn cls="hot" quiet disabled={busy} onClick={pay}>{busy ? 'Leyendo…' : 'Simular tarjeta'}</Btn></>
          : how === 'banco' ? <><div className="bank"><i className="ros" /><b>B</b></div><h3>{pz(pack.pz)}</h3><p>Aquí se abriría el Banco de La Placeta para que confirmes el cargo con tu PlacetaID.</p><Btn cls="hot" quiet disabled={busy} onClick={pay}>{busy ? 'Confirmando…' : 'Simular confirmación'}</Btn></>
            : <><div className="bank"><i className="ros" /><b>€</b></div><h3>{eur(pack.cents)}</h3><p>Aquí se abriría la pasarela de pago. Base {eur(base)} más {eur(iva)} de IVA.</p><Btn cls="hot" quiet disabled={busy} onClick={pay}>{busy ? 'Pagando…' : 'Simular pago'}</Btn></>}
        <Btn cls="line" onClick={() => setStep('elegir')} disabled={busy}>Cambiar forma de pago</Btn></div>}
      {step === 'hecho' && bill && <div className="payact"><div className="got"><Puk size={92} /><strong>+{bill.puks.toLocaleString('es-ES')}</strong></div><Bill r={bill} /><Btn cls="hot" onClick={onClose}>Volver a la tienda</Btn></div>}
    </div></div>);
}
const Bill = ({ r }: { r: Receipt }) => <dl className="facts bill"><div><dt>Justificante</dt><dd>{r.id}</dd></div><div><dt>Fecha</dt><dd>{new Date(r.at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</dd></div><div><dt>Forma de pago</dt><dd>{PAYMENTS.find((p) => p.id === r.how)?.name}</dd></div>{r.base && <><div><dt>Base</dt><dd>{r.base}</dd></div><div><dt>IVA 21 %</dt><dd>{r.iva}</dd></div></>}<div className="sum"><dt>Total simulado</dt><dd>{r.total}</dd></div></dl>;

export function Shop({ onClose }: { onClose(): void }) {
  const w = useWallet(), [pack, setPack] = useState<Pack | null>(null), [sure, setSure] = useState(''), [see, setSee] = useState<GameMeta | null>(null), [bills, setBills] = useState(false);
  const buy = (b: Bundle) => { const q = quote(b); if (q.price > w.puks) { sfx('back'); document.getElementById('puk-packs')?.scrollIntoView({ behavior: 'smooth' }); return; } if (sure !== b.id) { sfx('tap'); return setSure(b.id); } setSure(''); if (buyBundle(b.id)) { sfx('win'); sfx('cheer'); buzz([40, 40, 140]); } };
  return (<>
    <div className="sheet shop" role="dialog" aria-label="Tienda"><div>
      <div className="row between"><h2>Tienda</h2><IconBtn icon={Icon.close} label="Cerrar" onClick={onClose} /></div>
      <div className="purse"><Puk size={74} /><div><strong key={w.puks}>{w.puks.toLocaleString('es-ES')}</strong><p>Puks para conseguir juegos</p></div></div>
      <section className="block"><h3>Paquetes de juegos</h3><div className="bundles">{BUNDLES.map((b) => { const q = quote(b), all = b.id === 'todo'; return (
        <article key={b.id} className={`bundle ${all ? 'all' : ''}`} style={{ ['--bg' as string]: b.bg, ['--fg' as string]: b.fg }}>
          <div className="fan">{b.games.slice(0, all ? 5 : 3).map((id) => <button type="button" key={id} aria-label={GAMES.find((g) => g.id === id)!.name} onClick={() => { sfx('tap'); setSee(GAMES.find((g) => g.id === id)!); }}><Thumb id={id} /></button>)}</div>
          <h4>{b.name}</h4><p>{all ? `${b.text}, los ${b.games.length}` : b.games.map((id) => GAMES.find((g) => g.id === id)!.name).join(', ')}</p>
          {q.left.length ? <button type="button" className="buy" onClick={() => buy(b)}>{q.price > w.puks ? 'Te faltan' : sure === b.id ? 'Confirmar' : 'Comprar'} <Puk n={q.price > w.puks ? q.price - w.puks : q.price} size={20} />{q.price <= w.puks && <s>{q.full}</s>}</button> : <p className="mine">Ya lo tienes entero</p>}
          {q.left.length > 0 && q.left.length < b.games.length && <small>Solo pagas {q.left.length === 1 ? 'el que te falta' : `los ${q.left.length} que te faltan`}</small>}
        </article>); })}</div></section>
      <section className="block" id="puk-packs"><h3>Conseguir Puks</h3><p className="fake">De momento todo es simulado: no se cobra nada.</p><div className="packs">{PACKS.map((p, i) => <button type="button" key={p.id} onClick={() => { sfx('tap'); setPack(p); }}><span className="pile">{Array.from({ length: i + 1 }, (_, k) => <Puk key={k} size={30} />)}</span><strong>{p.puks.toLocaleString('es-ES')}</strong><span className="price">{eur(p.cents)}</span><small>o {pz(p.pz)}</small></button>)}</div><p className="code-sub">Precios en euros con el 21 % de IVA incluido. Con Placetas te {weekLeft() === 1 ? 'queda 1 compra' : `quedan ${weekLeft()} compras`} esta semana.</p></section>
      <section className="block"><h3>Ganarlos jugando</h3><dl className="facts">{([['Jugar una prueba', RATES.jugar], ['Ganarla', RATES.ganar], ['Cada estrella en cooperativo', RATES.estrella], ['Conseguir un vecino del álbum', RATES.vecino], ['Ganar un campeonato', RATES.campeonato], ['Primera partida del día', RATES.dia]] as const).map(([a, b]) => <div key={a}><dt>{a}</dt><dd><Puk n={b} size={18} /></dd></div>)}</dl></section>
      {w.bills.length > 0 && <section className="block"><button type="button" className="tolink" onClick={() => { sfx('tap'); setBills(!bills); }}>{bills ? 'Ocultar justificantes' : `Justificantes (${w.bills.length})`}</button>{bills && w.bills.map((r) => <Bill key={r.id} r={r} />)}</section>}
      <div className="soon"><i className="ros" /><div><strong>Descuento Placeta Joven</strong><p>Más adelante, precio rebajado para quien sea de Placeta Joven.</p></div></div>
      <p className="code-sub">Los Puks y los juegos se guardan en este aparato.</p>
    </div></div>
    {pack && <Checkout pack={pack} onClose={() => setPack(null)} />}
    {see && <Detail g={see} chosen={false} host={false} open={false} fits onShop={() => setSee(null)} onClose={() => setSee(null)} />}
  </>);
}
