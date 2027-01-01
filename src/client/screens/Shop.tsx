import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { GameMeta } from '../../shared/types.ts';
import { RULESET_NAMES } from '../../shared/types.ts';
import { buzz, MENU, playMusic, sfx } from '../audio.ts';
import { GAMES, loadClient } from '../kit.ts';
import { prefs } from '../prefs.ts';
import { buyGame, PACKS, PAYMENTS, purchase, RATES, wallet } from '../puks.ts';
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
  useEffect(() => { let off = false; loadClient(g.id).then((f) => { if (!off) playMusic(f().music ?? null); }); return () => { off = true; playMusic(MENU); }; }, [g.id]);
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

/** Galería de la sala: una ficha grande con el clip en marcha y el resto en miniatura. */
export function Gallery({ current, host, unlocked, fits, onPick, onShop }: { current: string | null; host: boolean; unlocked: string[]; fits(g: GameMeta): boolean; onPick(id: string | null): void; onShop(): void }) {
  const w = useWallet(), [view, setView] = useState(current ?? GAMES[0].id), [film, setFilm] = useState<GameMeta | null>(null), [sure, setSure] = useState(false);
  useEffect(() => { if (current) setView(current); }, [current]); useEffect(() => setSure(false), [view]);
  const g = GAMES.find((x) => x.id === view)!, open = unlocked.includes(g.id), mine = w.has(g.id), chosen = current === g.id, short = (g.price ?? 0) - w.puks;
  const see = (x: GameMeta) => { sfx('tap'); setView(x.id); if (host && unlocked.includes(x.id) && fits(x)) onPick(x.id); };
  const buy = () => { if (short > 0) return onShop(); if (!sure) return setSure(true); if (buyGame(g.id)) { sfx('win'); sfx('coin'); buzz([40, 40, 120]); if (host && fits(g)) setTimeout(() => onPick(g.id), 250); } };
  return (<>
    <div className="hero" style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg }}>
      <div className="hero-pic"><Clip id={g.id} /><button type="button" className="hero-play" onClick={() => { sfx('tap'); setFilm(g); }}><svg viewBox="0 0 24 24" aria-hidden><path d="M8 5l12 7-12 7z" fill="currentColor" /></svg>Ver tráiler</button>{chosen && <span className="hero-tag">Elegido</span>}</div>
      <div className="hero-txt"><h3>{g.name}</h3><p>{g.tagline}. {g.rulesets.map((r, i) => (i ? RULESET_NAMES[r].toLowerCase() : RULESET_NAMES[r])).join(', ')}.</p>
        {!fits(g) ? <p className="hero-note">No se juega en este modo</p>
          : !mine ? <div className="row">{open && <p className="hero-note">Lo pone el anfitrión: puedes jugar</p>}<button type="button" className="buy" onClick={buy}>{short > 0 ? <>Te faltan <Puk n={short} size={20} /></> : sure ? <>Confirmar <Puk n={g.price} size={20} /></> : <>Comprar <Puk n={g.price} size={20} /></>}</button></div>
            : !open ? <p className="hero-note">Tú lo tienes, pero lo necesita el anfitrión</p> : host && !chosen ? <div className="row"><button type="button" className="buy" onClick={() => see(g)}>Jugar a este</button></div> : null}
      </div></div>
    <div className="shelf" role="radiogroup" aria-label="Juegos">
      {GAMES.map((x) => <button type="button" key={x.id} role="radio" aria-checked={view === x.id} className={`tile ${current === x.id ? 'chosen' : ''} ${fits(x) ? '' : 'nofit'}`} onClick={() => see(x)}><Thumb id={x.id} /><strong>{x.name}</strong>{!unlocked.includes(x.id) && <span className="lock"><Puk n={x.price} size={17} /></span>}</button>)}
      <button type="button" role="radio" aria-checked={!current} disabled={!host} className={`tile luck ${current ? '' : 'chosen'}`} onClick={() => { sfx('tap'); onPick(null); }}><i className="ros" /><strong>Al azar</strong></button>
    </div>
    <p className="code-sub">En camino: El Templo Perdido, Turbo Circuit, El Gran Desafío y Operación Museo.</p>
    {film && createPortal(<Trailer g={film} onClose={() => setFilm(null)} />, document.querySelector('.stage')!)}
  </>);
}

export function Shop({ onClose }: { onClose(): void }) {
  const w = useWallet(), [got, setGot] = useState(0);
  return (
    <div className="sheet shop" role="dialog" aria-label="Tienda de Puks"><div>
      <div className="row between"><h2>Puks</h2><IconBtn icon={Icon.close} label="Cerrar" onClick={onClose} /></div>
      <div className="purse"><Puk size={74} /><div><strong key={w.puks}>{w.puks.toLocaleString('es-ES')}</strong><p>{got ? `Has recibido ${got} Puks de prueba` : 'Sirven para conseguir juegos nuevos'}</p></div></div>
      <section className="block"><span className="lab">Añadir Puks de prueba</span><div className="packs">{PACKS.map((p, i) => <button type="button" key={p} onClick={() => { if (purchase(p)) { setGot(p); sfx('coin'); sfx('power'); buzz(40); } }}><span className="pile">{Array.from({ length: i + 2 }, (_, k) => <Puk key={k} size={30} />)}</span><strong>{p}</strong><small>Gratis, de prueba</small></button>)}</div>
        <p className="code-sub">{PAYMENTS[0].text} Los Puks y los juegos se guardan en este aparato.</p></section>
      <section className="block"><span className="lab">Ganar Puks jugando</span><dl className="facts">{([['Jugar una prueba', RATES.jugar], ['Ganarla', RATES.ganar], ['Cada estrella en cooperativo', RATES.estrella], ['Conseguir un vecino del álbum', RATES.vecino], ['Ganar un campeonato', RATES.campeonato], ['Primera partida del día', RATES.dia]] as const).map(([a, b]) => <div key={a}><dt>{a}</dt><dd><Puk n={b} size={18} /></dd></div>)}</dl></section>
      <section className="block"><span className="lab">Próximamente</span>{PAYMENTS.filter((p) => !p.on).map((p) => <div className="soon" key={p.id}><i className="ros" /><div><strong>{p.name}</strong><p>{p.text}</p></div></div>)}</section>
    </div></div>);
}
