import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { GameMeta } from '../../shared/types.ts';
import { minFor, RULESET_NAMES } from '../../shared/types.ts';
import { buzz, MENU, playMusic, sfx } from '../audio.ts';
import { GAMES, loadClient, loadPreview } from '../kit.ts';
import { prefs } from '../prefs.ts';
import { IOS, BUNDLES, buyBundle, buyGame, eur, PACKS, PAYMENTS, purchase, pz, quote, RATES, split, wallet, MONTH_MAX, monthLeft, monthUsed, bankCheck, bankDrop, bankStart, inEuros, openShop, playBuy, shop, type Bundle, type Pack, type PayId, type Receipt, type Wait } from '../puks.ts';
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
const Cover = ({ g, state, people, onClick }: { people: number; g: GameMeta; state: 'chosen' | 'open' | 'locked' | 'nofit'; onClick(): void }) => (
  <button type="button" className={`tile ${state}`} style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg }} aria-label={`${g.name}${state === 'chosen' ? ', elegido' : state === 'locked' ? `, cuesta ${g.price} Puks` : ''}`} onClick={onClick}>
    <Thumb id={g.id} /><em className={people < minFor(g) ? 'few' : ''}>{people < minFor(g) ? `Faltan ${minFor(g) - people}` : `${minFor(g)}+`}{Icon.people}</em><strong>{g.name}</strong>{state === 'locked' && <span className="lock"><Puk n={g.price} size={17} /></span>}{state === 'chosen' && <span className="lock ok">Elegido</span>}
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
export function Detail({ g, chosen, host, open, fits, option, level, onLevel, onOption, onPick, onShop, onClose }: { option?: string; level?: number; onLevel?(v: 1 | 2 | 3): void; onOption?(v: string | null): void; g: GameMeta; chosen: boolean; host: boolean; open: boolean; fits: boolean; onPick?(id: string): void; onShop(): void; onClose(): void }) {
  const w = useWallet(), [film, setFilm] = useState(false), [sure, setSure] = useState(false), mine = w.has(g.id), short = (g.price ?? 0) - w.puks, pack = BUNDLES.find((b) => b.id !== 'todo' && b.games.includes(g.id));
  const buy = () => { if (short > 0) return onShop(); if (!sure) { sfx('tap'); return setSure(true); } if (buyGame(g.id)) { sfx('win'); sfx('coin'); buzz([40, 40, 120]); } };
  return createPortal(
    <div className="sheet detail" role="dialog" aria-label={g.name} style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg, ['--dk' as string]: g.theme.fg === '#ffffff' ? '#250e62' : g.theme.fg }}>
      <div className="det-pic"><Clip id={g.id} /><button type="button" className="det-x" aria-label="Cerrar" onClick={() => { sfx('back'); onClose(); }}>{Icon.close}</button><button type="button" className="hero-play" onClick={() => { sfx('tap'); setFilm(true); }}><svg viewBox="0 0 24 24" aria-hidden><path d="M8 5l12 7-12 7z" fill="currentColor" /></svg>Tráiler</button></div>
      <div className="det-txt">
        <h2>{g.name}</h2><p className="det-tag">{g.tagline}</p>
        <p className="det-meta"><span>{minFor(g) === 1 ? 'Desde 1 jugador' : `Mínimo ${minFor(g)} jugadores`}</span><span>{g.duration < 120 ? `${g.duration} s` : `${g.duration / 60} min`.replace('.', ',')}</span><span>{g.price ? <Puk n={g.price} size={18} /> : 'Gratis'}</span></p>
        {minFor(g) > 1 && <p className="det-min">Si no llegáis, añadid bots en la sala.</p>}
        {g.levels && onLevel && <><h3>Nivel</h3><div className="levels" role="radiogroup" aria-label="Nivel">{g.levels.map((n, i) => <button type="button" role="radio" key={n} aria-checked={level === i + 1} onClick={() => { sfx('toggle'); onLevel((i + 1) as 1 | 2 | 3); }}><strong>{n}</strong><small>{['Pocas notas', 'Con ritmo', 'Todas las notas'][i]}</small></button>)}</div></>}
        {g.option && <Options g={g} value={option} onSet={onOption} />}
        <h3>Cómo se juega</h3>
        <ol className="det-how">{g.controls.map((c, i) => <li key={i}>{Icon[c.gesture]}<span>{c.text}</span></li>)}</ol>
        <h3>Qué hay que hacer</h3>
        <dl className="det-goal">{g.rulesets.map((r) => <div key={r}><dt>{RULESET_NAMES[r]}</dt><dd>{g.goal[r]}</dd></div>)}</dl>
        {!mine && pack && <p className="det-pack">Sale más barato en el pack {pack.name}, en la tienda.</p>}
      </div>
      <div className="det-dock">
        {!mine ? <>{open ? <p>Lo pone el anfitrión: hoy puedes jugar</p> : <p>Como mucho, {inEuros(g.price!)} en Puks comprados</p>}<button type="button" className="buy" onClick={buy}>{short > 0 ? <>Te faltan <Puk n={short} size={20} /></> : sure ? <>Confirmar <Puk n={g.price} size={20} /></> : <>Comprar <Puk n={g.price} size={20} /></>}</button></>
          : !onPick ? <p>Ya es tuyo</p> : chosen ? <p>Es el juego elegido</p> : !fits ? <p>No se juega en el modo elegido</p> : !open ? <p>Tú lo tienes, pero hace falta que lo tenga el anfitrión</p> : host ? <button type="button" className="buy" onClick={() => { sfx('lock'); buzz(30); onPick(g.id); onClose(); }}>Jugar a este</button> : <p>Lo elige el anfitrión</p>}
      </div>
      {film && createPortal(<Trailer g={g} onClose={() => setFilm(false)} />, document.querySelector('.stage')!)}
    </div>, document.querySelector('.stage')!);
}

/** Galería de la sala: portadas pequeñas; al tocar una se abre su ficha. */
export function Gallery({ current, host, unlocked, fits, options, people, level, onLevel, onOption, onPick, onShop }: { people: number; level: number; onLevel(v: 1 | 2 | 3): void; options: Record<string, string>; onOption(id: string, v: string | null): void; current: string | null; host: boolean; unlocked: string[]; fits(g: GameMeta): boolean; onPick(id: string | null): void; onShop(): void }) {
  const [view, setView] = useState<GameMeta | null>(null), ready = GAMES.filter((g) => unlocked.includes(g.id)).sort((a, b) => +fits(b) - +fits(a)), rest = GAMES.filter((g) => !unlocked.includes(g.id)).sort((a, b) => a.price! - b.price!);
  const see = (g: GameMeta) => { sfx('tap'); setView(g); };
  const now = GAMES.find((g) => g.id === current);
  return (<>
    {now?.option && <button type="button" className="nowopt" onClick={() => see(now)}><span>{now.option.label}</span><strong>{now.option.values.find((v) => v.id === options[now.id])?.name ?? 'Al azar'}</strong><em>Cambiar</em></button>}
    <div className="shelf" aria-label="Juegos listos">
      <button type="button" aria-pressed={!current} disabled={!host} className={`tile luck ${current ? '' : 'chosen'}`} onClick={() => { sfx('tap'); onPick(null); }}><i className="ros" /><strong>Al azar</strong></button>
      {ready.map((g) => <Cover people={people} key={g.id} g={g} state={current === g.id ? 'chosen' : fits(g) ? 'open' : 'nofit'} onClick={() => see(g)} />)}
    </div>
    {rest.length > 0 && <><div className="row between shelf-head"><span className="lab">Por conseguir</span><button type="button" className="tolink" onClick={() => { sfx('tap'); start = 'packs'; onShop(); }}>Ver packs</button></div><div className="shelf">{rest.map((g) => <Cover people={people} key={g.id} g={g} state="locked" onClick={() => see(g)} />)}</div></>}
    {view && <Detail g={view} chosen={current === view.id} host={host} open={unlocked.includes(view.id)} fits={fits(view)} option={options[view.id]} level={level} onLevel={host ? onLevel : undefined} onOption={host && unlocked.includes(view.id) ? (v) => onOption(view.id, v) : undefined} onPick={onPick} onShop={() => { setView(null); onShop(); }} onClose={() => setView(null)} />}
  </>);
}

/** Pago simulado: resumen, el gesto de cada forma de pago y justificante. */
function Checkout({ pack, first, onClose }: { pack: Pack; first: PayId; onClose(): void }) {
  const [how, setHow] = useState<PayId>(first), [step, setStep] = useState<'elegir' | 'pagar' | 'hecho'>('elegir'), [left, setLeft] = useState(60), [bill, setBill] = useState<Receipt | null>(null), [busy, setBusy] = useState(false), coins = how !== 'euros', { base, iva } = split(pack.cents), total = coins ? pz(pack.pz) : eur(pack.cents);
  useEffect(() => { if (step !== 'pagar' || how !== 'tap') return; setLeft(60); const i = setInterval(() => setLeft((v) => { if (v <= 1) { setStep('elegir'); sfx('back'); return 60; } return v - 1; }), 1000); return () => clearInterval(i); }, [step, how]);
  const pay = () => { if (busy) return; setBusy(true); sfx('lock'); buzz([30, 40, 30]); setTimeout(() => { const r = purchase(pack.id, how); setBusy(false); if (!r) return setStep('elegir'); setBill(r); setStep('hecho'); sfx('coin'); sfx('win'); buzz([40, 40, 140]); }, 900); };
  return (
    <div className="sheet pay" role="dialog" aria-label="Pago simulado"><div>
      <div className="row between"><h2>{step === 'hecho' ? 'Hecho' : pack.name}</h2><IconBtn icon={Icon.close} label="Cerrar" onClick={onClose} /></div>
      <p className="fake">Pago simulado: no se cobra nada ni se pide ningún dato.</p>
      {step === 'elegir' && <>
        <div className="paylist" role="radiogroup" aria-label="Forma de pago">{PAYMENTS.map((p) => { const nfc = p.id === 'tap' && IOS, off = nfc || (p.id !== 'euros' && pack.puks > monthLeft()); return <button type="button" role="radio" key={p.id} disabled={off} aria-checked={how === p.id} onClick={() => { sfx('toggle'); setHow(p.id); }}><i className={`pm pm-${p.id}`} aria-hidden>{p.id === 'euros' ? '€' : p.id === 'tap' ? 'Pz' : 'B'}</i><span><strong>{p.name}</strong><small>{nfc ? 'En iPhone no funciona: usa el Banco' : off ? 'Pasa del tope de este mes' : p.text}</small></span><b>{p.id === 'euros' ? eur(pack.cents) : pz(pack.pz)}</b></button>; })}</div>
        <dl className="facts bill"><div><dt>Recibes</dt><dd><Puk n={pack.puks} size={18} /></dd></div>{!coins && <><div><dt>Base</dt><dd>{eur(base)}</dd></div><div><dt>IVA 21 %</dt><dd>{eur(iva)}</dd></div></>}<div className="sum"><dt>Total</dt><dd>{total}</dd></div></dl>
        {coins && <p className="code-sub">Después te quedarán {(monthLeft() - pack.puks).toLocaleString('es-ES')} Puks con Placetas este mes.</p>}
        <Btn cls="hot" onClick={() => setStep('pagar')}>Seguir</Btn></>}
      {step === 'pagar' && <div className="payact">
        {how === 'tap' ? <><div className={`tap ${busy ? 'ok' : ''}`}><i /><i /><i /><span className="tapcard"><b>Pz</b></span></div><h3>{pz(pack.pz)}</h3><p>Acerca tu tarjeta Placeta Tap a la parte trasera del móvil. Quedan {left} s.</p><Btn cls="hot" quiet disabled={busy} onClick={pay}>{busy ? 'Leyendo…' : 'Simular tarjeta'}</Btn></>
          : how === 'banco' ? <><div className="bank"><i className="ros" /><b>B</b></div><h3>{pz(pack.pz)}</h3><p>Aquí se abriría el Banco de La Placeta para que confirmes el cargo con tu PlacetaID.</p><Btn cls="hot" quiet disabled={busy} onClick={pay}>{busy ? 'Confirmando…' : 'Simular confirmación'}</Btn></>
            : <><div className="bank"><i className="ros" /><b>€</b></div><h3>{eur(pack.cents)}</h3><p>Aquí se abriría la pasarela de pago. Base {eur(base)} más {eur(iva)} de IVA.</p><Btn cls="hot" quiet disabled={busy} onClick={pay}>{busy ? 'Pagando…' : 'Simular pago'}</Btn></>}
        <Btn cls="line" onClick={() => setStep('elegir')} disabled={busy}>Cambiar forma de pago</Btn></div>}
      {step === 'hecho' && bill && <div className="payact"><div className="got"><Puk size={92} /><strong>+{bill.puks.toLocaleString('es-ES')}</strong></div><Bill r={bill} /><Btn cls="hot" onClick={onClose}>Volver a la tienda</Btn></div>}
    </div></div>);
}
const Terms = () => <p className="terms">Al pagar aceptas las <a href="/legal/condiciones.html" target="_blank" rel="noopener">condiciones de compra</a>. Tienes 14 días para devolver los Puks sin gastar. Si eres menor, pide permiso en casa.</p>;
const left2 = (t: string) => { const s = Math.max(0, Math.round((Date.parse(t) - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ENDS: Record<string, string> = { rechazado: 'El Banco ha rechazado el pago. No se te ha cobrado nada.', cancelado: 'Has cancelado el pago. No se te ha cobrado nada.', caducado: 'El código ha caducado. No se te ha cobrado nada.', fallido: 'El pago no ha salido. No se te ha cobrado nada.' };

/** Pago con Placetas: se crea el cobro, el cliente lo aprueba en la app de su banco y aquí se espera la respuesta. */
function BankPay({ pack, onDone }: { pack: Pack; onDone(r: Receipt | null): void }) {
  const w = useWallet(), q = w.wait, [dip, setDip] = useState(''), [medio, setMedio] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), [, tick] = useState(0), [copied, setCopied] = useState(false), end = useRef(onDone); end.current = onDone;
  useEffect(() => { if (!q) return; let off = false, t = 0; const clock = setInterval(() => tick((n) => n + 1), 1000);
    const look = async () => { try { const r = await bankCheck(); if (off) return; if (r.state === 'pagado') return end.current(r.bill ?? null); if (r.state !== 'pendiente') return setBad(ENDS[r.state] ?? 'El pago no se ha completado.'); } catch { /* sin conexión: se vuelve a probar */ } if (!off) t = window.setTimeout(look, 4000); };
    t = window.setTimeout(look, 1500); return () => { off = true; clearTimeout(t); clearInterval(clock); }; }, [q?.id]);
  const go = async (e: FormEvent) => { e.preventDefault(); if (busy) return; setBusy(true); setBad(''); sfx('tap'); try { await bankStart(pack, dip, medio); setDip(''); setMedio(''); sfx('lock'); } catch (x) { setBad((x as Error).message); sfx('back'); } setBusy(false); };
  if (q) { const p = PACKS.find((x) => x.id === q.pack)!; return (<div className="payact">
    <p>Abre la app de tu banco, entra en pagar con código y escribe este. Aquí se confirma solo.</p>
    <button type="button" className="paycode" aria-label={`Copiar el código ${q.codigo}`} onClick={() => { navigator.clipboard?.writeText(q.codigo).then(() => { setCopied(true); sfx('toggle'); }).catch(() => {}); }}><strong>{q.codigo}</strong><small>{copied ? 'Copiado' : 'Toca para copiar'}</small></button>
    <dl className="facts bill"><div><dt>Recibes</dt><dd><Puk n={p.puks} size={18} /></dd></div>{q.total !== p.pz && <div><dt>Comisión del banco</dt><dd>{pz(q.total - p.pz)}</dd></div>}<div className="sum"><dt>Total</dt><dd>{pz(q.total)}</dd></div></dl>
    {q.aviso && <p className="code-sub">{q.aviso}</p>}
    <p className="waiting" role="status">Esperando a tu banco. El código vale {left2(q.expira)}</p>
    <Btn cls="line" onClick={() => { bankDrop(); setBad(''); }}>Dejarlo</Btn><p className="code-sub">Si ya lo habías aprobado, los Puks te llegan igual al abrir la tienda.</p></div>); }
  return (<form className="payform" onSubmit={go}>
    <label>Tu DIP<input value={dip} onChange={(e) => setDip(e.target.value)} placeholder="DIP-12345678A" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={28} required /></label>
    <label>Cuenta o referencia de tu tarjeta<input value={medio} onChange={(e) => setMedio(e.target.value)} placeholder="PZ-0001-0001" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={64} required /></label>
    <p className="code-sub">Solo sirven para pedir el cobro a tu banco: no se guardan. Nunca te pediremos tu contraseña ni tu PIN.</p>
    {bad && <p className="paybad" role="alert">{bad}</p>}<Terms />
    <button type="submit" className="btn hot" disabled={busy}>{busy ? 'Pidiendo el código' : `Pagar ${pz(pack.pz)}`}</button></form>);
}

/** Cobro de verdad: en la app de Google Play, euros; en la web y en la app suelta, Placetas. */
function RealCheckout({ pack, onClose }: { pack: Pack; onClose(): void }) {
  const [bill, setBill] = useState<Receipt | null>(null), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), [item, setItem] = useState(pack);
  const win = (r: Receipt | null) => { if (r) setItem(PACKS.find((p) => p.name === r.what) ?? pack); setBill(r); setOk(true); sfx('coin'); sfx('win'); buzz([40, 40, 140]); };
  const google = async () => { if (busy) return; setBusy(true); setBad(''); sfx('tap'); const r = await playBuy(pack); setBusy(false); if (r.why) { sfx('back'); setBad(r.why); } else win(r.bill ?? null); };
  return (
    <div className="sheet pay" role="dialog" aria-label="Pago"><div>
      <div className="row between"><h2>{ok ? 'Hecho' : pack.name}</h2><IconBtn icon={Icon.close} label="Cerrar" onClick={onClose} /></div>
      {ok ? <div className="payact"><div className="got"><Puk size={92} /><strong>+{item.puks.toLocaleString('es-ES')}</strong></div>{bill && <Bill r={bill} />}<Btn cls="hot" onClick={onClose}>Volver a la tienda</Btn></div>
        : shop.play ? <div className="payact"><dl className="facts bill"><div><dt>Recibes</dt><dd><Puk n={pack.puks} size={18} /></dd></div><div className="sum"><dt>Total, impuestos incluidos</dt><dd>{shop.price(pack)}</dd></div></dl>{bad && <p className="paybad" role="alert">{bad}</p>}<Terms /><Btn cls="hot" quiet disabled={busy} onClick={google}>{busy ? 'Abriendo Google Play' : 'Pagar con Google Play'}</Btn></div>
          : <BankPay pack={pack} onDone={win} />}
    </div></div>);
}

const Bill = ({ r }: { r: Receipt }) => <dl className="facts bill"><div><dt>Justificante</dt><dd>{r.id}</dd></div><div><dt>Fecha</dt><dd>{new Date(r.at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</dd></div><div><dt>Forma de pago</dt><dd>{PAYMENTS.find((p) => p.id === r.how)?.name}</dd></div>{r.base && <><div><dt>Base</dt><dd>{r.base}</dd></div><div><dt>IVA 21 %</dt><dd>{r.iva}</dd></div></>}<div className="sum"><dt>{r.id.startsWith('PRUEBA') ? 'Total simulado' : 'Total'}</dt><dd>{r.total}</dd></div></dl>;

/** Pestaña con la que se abre la próxima vez. */
let start: Tab = 'puks';
type Tab = 'puks' | 'packs' | 'ganar';
export function Shop({ onClose }: { onClose(): void }) {
  const w = useWallet(), [tab, setTab] = useState<Tab>(() => { const t = start; start = 'puks'; return t; }), [pack, setPack] = useState<[Pack, PayId] | null>(null), [sure, setSure] = useState(''), [see, setSee] = useState<GameMeta | null>(null), [bills, setBills] = useState(false), left = monthLeft(), used = monthUsed(), real = shop.mode === 'real', none = real && !shop.bank && !shop.play;
  useEffect(() => { void openShop().then(() => { const q = wallet.wait; if (q && shop.bank) setPack([PACKS.find((p) => p.id === q.pack)!, 'banco']); }); }, []);
  const buy = (b: Bundle) => { const q = quote(b); if (q.price > w.puks) { sfx('back'); return setTab('puks'); } if (sure !== b.id) { sfx('tap'); return setSure(b.id); } setSure(''); if (buyBundle(b.id)) { sfx('win'); sfx('cheer'); buzz([40, 40, 140]); } };
  return (<>
    <div className="sheet shop" role="dialog" aria-label="Tienda"><div>
      <div className="shop-top"><h2>Tienda</h2><span className="bal"><Puk n={w.puks} size={28} /></span><IconBtn icon={Icon.close} label="Cerrar" onClick={onClose} /></div>
      <div className="tabs" role="tablist">{([['puks', 'Puks'], ['packs', 'Juegos en pack'], ['ganar', 'Ganar']] as [Tab, string][]).map(([t, n]) => <button type="button" role="tab" key={t} aria-selected={tab === t} onClick={() => { sfx('toggle'); setTab(t); }}>{n}</button>)}</div>
      {tab === 'puks' && <>
        <div className="offers">{PACKS.map((p) => { const off = p.puks > left; return <div key={p.id} className="offer"><Puk size={42} /><div><strong>{p.puks.toLocaleString('es-ES')}</strong><small>{p.name}</small></div>{(!real || shop.play) && <button type="button" className="eur" aria-label={`${p.puks} Puks por ${eur(p.cents)}`} onClick={() => { sfx('tap'); setPack([p, 'euros']); }}>{real ? shop.price(p) : eur(p.cents)}</button>}{(!real || shop.bank) && <button type="button" className="pz" disabled={off || shop.mode === 'mirando'} aria-label={`${p.puks} Puks por ${pz(p.pz)}`} onClick={() => { sfx('tap'); setPack([p, IOS || real ? 'banco' : 'tap']); }}>{pz(p.pz)}</button>}</div>; })}</div>
        {(!real || shop.bank) && <div className="cap"><span>Con Placetas este mes</span><b>{used.toLocaleString('es-ES')} de {MONTH_MAX.toLocaleString('es-ES')}</b><i><u style={{ width: `${(used / MONTH_MAX) * 100}%` }} /></i></div>}
        {none ? <p className="fake">Ahora mismo no se pueden comprar Puks. Puedes ganarlos jugando.</p> : !real ? <p className="fake">Todo es simulado: no se cobra nada. En euros, IVA del 21 % incluido.</p> : null}
        {w.bills.length > 0 && <><button type="button" className="tolink" onClick={() => { sfx('tap'); setBills(!bills); }}>{bills ? 'Ocultar justificantes' : `Justificantes (${w.bills.length})`}</button>{bills && w.bills.map((r) => <Bill key={r.id} r={r} />)}</>}
      </>}
      {tab === 'packs' && <div className="bundles">{BUNDLES.map((b) => { const q = quote(b), all = b.id === 'todo', lack = q.price > w.puks; return (
        <article key={b.id} className="bundle" style={{ ['--bg' as string]: b.bg, ['--fg' as string]: b.fg }}>
          <div><h4>{b.name}</h4><p>{all ? `Los ${b.games.length} juegos de pago` : `${b.games.length} juegos, ${Math.round(b.off * 100)} % menos`}</p></div>
          {q.left.length ? <button type="button" className="buy" onClick={() => buy(b)}>{lack ? 'Faltan' : sure === b.id ? 'Confirmar' : ''} <Puk n={lack ? q.price - w.puks : q.price} size={20} /></button> : <p className="mine">Ya es tuyo</p>}
          {q.left.length > 0 && <small>Como mucho, {inEuros(q.price)} en Puks comprados</small>}
          <div className="strip">{b.games.map((id) => { const g = GAMES.find((x) => x.id === id)!; return <button type="button" key={id} aria-label={g.name} className={w.has(id) ? 'has' : ''} onClick={() => { sfx('tap'); setSee(g); }}><Thumb id={id} /></button>; })}</div>
          {q.left.length > 0 && q.left.length < b.games.length && <small>Solo pagas {q.left.length === 1 ? 'el que te falta' : `los ${q.left.length} que te faltan`}</small>}
        </article>); })}</div>}
      {tab === 'ganar' && <><dl className="facts">{([['Jugar una prueba', RATES.jugar], ['Ganarla', RATES.ganar], ['Cada estrella en cooperativo', RATES.estrella], ['Conseguir un vecino del álbum', RATES.vecino], ['Ganar un campeonato', RATES.campeonato], ['Primera partida del día', RATES.dia]] as const).map(([a, b]) => <div key={a}><dt>{a}</dt><dd><Puk n={b} size={18} /></dd></div>)}</dl>
        <div className="soon"><i className="ros" /><div><strong>Descuento Placeta Joven</strong><p>Más adelante, precio rebajado para quien sea de Placeta Joven.</p></div></div><p className="code-sub">Los Puks y los juegos se guardan en este aparato.</p></>}
      <nav className="legal" aria-label="Textos legales"><a href="/legal/condiciones.html" target="_blank" rel="noopener">Condiciones de compra</a><a href="/legal/privacidad.html" target="_blank" rel="noopener">Privacidad</a><a href="/legal/aviso.html" target="_blank" rel="noopener">Aviso legal</a></nav>
    </div></div>
    {pack && real && <RealCheckout pack={pack[0]} onClose={() => setPack(null)} />}
    {pack && !real && <Checkout pack={pack[0]} first={pack[1]} onClose={() => setPack(null)} />}
    {see && <Detail g={see} chosen={false} host={false} open={false} fits onShop={() => setSee(null)} onClose={() => setSee(null)} />}
  </>);
}
