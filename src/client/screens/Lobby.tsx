import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { MAX_PLAYERS, MODE_NAMES, RULESET_NAMES, TEAM_NAMES, type ModeId, type RoomState, type Ruleset, type Settings } from '../../shared/types.ts';
import { GAMES } from '../kit.ts';
import { leave, net, socket, toast } from '../net.ts';
import { setPrefs } from '../prefs.ts';
import { Art, Btn, Icon, IconBtn, Stepper } from '../ui.tsx';
import { Face } from '../Face.tsx';
import { FacePick, Swatches } from './Home.tsx';
import { gyro } from '../gyro.ts';
import { album, VECINOS } from '../album.ts';
import { sfx } from '../audio.ts';
import { SCREEN } from '../role.ts';

const MODE_HINT: Record<ModeId, string> = {
  quick: 'Un juego suelto con sus reglas habituales.', championship: 'Varias pruebas seguidas. Los puntos se acumulan hasta el podio.', ffa: 'Cada cual por su cuenta.',
  teams: 'Dos equipos. Toca tu plaza para cambiar de bando.', coop: 'Todos a una contra el reloj.', survival: 'Vidas contadas: gana quien aguante.', custom: 'Elige juego, reglas, duración y dificultad.',
};
const DIFF: [1 | 2 | 3, string][] = [[1, 'Suave'], [2, 'Normal'], [3, 'Dura']];

export function Lobby({ room, onCalibrate, onSettings, onAlbum }: { onAlbum(): void; room: RoomState; onCalibrate(): void; onSettings(): void }) {
  const me = room.players.find((p) => p.id === net.me) ?? room.players[0], host = room.hostId === net.me, s = room.settings;
  const [qr, setQr] = useState(''), [big, setBig] = useState(false), [edit, setEdit] = useState(false);
  const seats = useRef<HTMLDivElement>(null);
  const url = `${location.origin}/?sala=${room.code}`;
  useEffect(() => { QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#0d1670', light: '#ffffff' } }).then(setQr); }, [url]);
  // Los puntos de cada plaza se mueven con el mando de su dueño, en directo.
  useEffect(() => {
    const f = (l: [string, number, number][]) => { for (const [id, x, y] of l) { const e = seats.current?.querySelector<HTMLElement>(`[data-id="${id}"] .dot`); if (e) e.style.transform = `translate(${x * 16}px,${-y * 9}px)`; } };
    socket.on('ptr', f); return () => { socket.off('ptr', f); };
  }, []);
  const count = useRef(room.players.length);
  useEffect(() => { const n = room.players.length; if (n !== count.current) sfx(n > count.current ? 'join' : 'leave'); count.current = n; }, [room.players.length]);
  const set = (p: Partial<Settings>) => socket.emit('settings', p);
  const share = async () => {
    try { if (navigator.share) await navigator.share({ title: 'Puntero Party', text: `Entra en mi sala: ${room.code}`, url }); else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } } catch { /* cancelado */ }
  };
  const ruleset = s.mode === 'custom' ? s.ruleset : (['ffa', 'teams', 'coop', 'survival'] as string[]).includes(s.mode) ? (s.mode as Ruleset) : null;
  const pending = room.players.filter((p) => !p.bot && p.connected && p.sensor === 'none');
  const ready = me.sensor !== 'none', showTeams = ruleset === 'teams' || s.mode === 'championship' || s.mode === 'quick';
  const game = GAMES.find((g) => g.id === s.gameId);

  return (<>
    <div className="scroll"><div className="lobby">
      <div className="corner"><IconBtn icon={Icon.exit} label="Salir de la sala" onClick={leave} /><IconBtn icon={Icon.gear} label="Ajustes" onClick={onSettings} /></div>
      <header className="lobby-top">
        <button type="button" className="qr" aria-label="Ampliar código QR" onClick={() => setBig(true)} dangerouslySetInnerHTML={{ __html: qr }} />
        <div><p className="code-sub">Código de la sala</p><p className="code">{room.code}</p><button type="button" className="share" onClick={share}>Invitar con un enlace</button></div>
      </header>

      <section className="block">
        <div className="row between"><span className="lab">{room.players.length} de {MAX_PLAYERS} jugadores</span>
          {host && <div className="row"><Btn cls="line sm" disabled={!room.players.some((p) => p.bot)} onClick={() => socket.emit('bot', { remove: true })}>Quitar bot</Btn><Btn cls="line sm" disabled={room.players.length >= MAX_PLAYERS} onClick={() => socket.emit('bot', { add: true })}>Añadir bot</Btn></div>}
        </div>
        <div className="crew" ref={seats}>
          {room.players.map((p) => (
            <button type="button" key={p.id} data-id={p.id} className={`seat ${p.connected ? '' : 'off'} ${p.sensor !== 'none' ? 'ok' : ''} ${showTeams ? `team${p.team}` : ''}`} style={{ ['--c' as string]: p.color }}
              onClick={() => { if (p.id === me.id) { if (ruleset === 'teams') socket.emit('profile', { team: me.team ? 0 : 1 }); else setEdit(true); } else if (host && !p.bot && confirmKick(p.name)) socket.emit('kick', { id: p.id }); }}>
              <Face cls="dot" look={p.look} color={p.color} size={58} mood={!p.connected ? 'triste' : p.sensor === 'none' ? 'bien' : 'feliz'} /><strong>{p.name}</strong>
              <small>{!p.connected ? 'Sin conexión' : p.bot ? 'Bot' : ruleset === 'teams' ? TEAM_NAMES[p.team] : p.screen && !p.pad ? 'Falta su mando' : p.sensor === 'none' ? 'Sin calibrar' : p.id === me.id ? 'Tú' : p.id === room.hostId ? 'Anfitrión' : 'Listo'}</small>
            </button>))}
          {Array.from({ length: Math.max(0, (room.players.length > 4 ? 8 : 4) - room.players.length) }, (_, i) => <div key={i} className="seat free">Libre</div>)}
        </div>
      </section>

      <section className="block">
        <span className="lab">Modo</span>
        <div className="chips" role="radiogroup" aria-label="Modo de juego">{(Object.keys(MODE_NAMES) as ModeId[]).map((m) => <button type="button" key={m} role="radio" aria-checked={s.mode === m} className="chip" disabled={!host} onClick={() => { sfx('toggle'); set({ mode: m }); }}>{MODE_NAMES[m]}</button>)}</div>
        <p className="code-sub">{MODE_HINT[s.mode]}</p>
      </section>

      {s.mode !== 'championship' && <section className="block">
        <span className="lab">Juego</span>
        <div className="cards" role="radiogroup" aria-label="Juego">
          {GAMES.map((g) => { const ok = !ruleset || s.mode === 'custom' || g.rulesets.includes(ruleset); return (
            <button type="button" key={g.id} role="radio" aria-checked={s.gameId === g.id} disabled={!host || !ok} className="gcard" style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg, opacity: ok ? 1 : undefined }} onClick={() => { sfx('tap'); set({ gameId: g.id }); }}>{Art[g.id]}<h3>{g.name}</h3><p>{g.tagline}</p></button>); })}
          <button type="button" role="radio" aria-checked={!s.gameId} disabled={!host} className="gcard any" style={{ opacity: 1 }} onClick={() => { sfx('tap'); set({ gameId: null }); }}><h3>Al azar</h3><p>Que decida la sala</p></button>
        </div>
      </section>}

      <button type="button" className="albumbtn" onClick={() => { sfx('tap'); onAlbum(); }}><span>{VECINOS.slice(0, 5).map((v) => <Face key={v.id} look={v.look} color="#ffb800" size={44} mood="feliz" cls={album.got.includes(v.id) ? '' : 'dark'} />)}</span><strong>Álbum de vecinos</strong><b>{album.got.length}/{VECINOS.length}</b></button>

      <section className="opts">
        {s.mode === 'championship' && host && <Stepper label="Pruebas" values={[2, 3, 4, 5, 6, 7, 8].map((n) => [n, String(n)])} value={s.rounds} onChange={(rounds) => set({ rounds })} />}
        {s.mode === 'custom' && host && <>
          <Stepper label="Reglas" values={((game?.rulesets ?? ['ffa', 'teams', 'coop', 'survival']) as Ruleset[]).map((r) => [r, RULESET_NAMES[r]])} value={s.ruleset} onChange={(r) => set({ ruleset: r })} />
          <Stepper label="Duración" values={[60, 90, 120, 150, 180, 240, 300].map((n) => [n, `${n / 60} min`.replace('.', ',')])} value={s.duration} onChange={(duration) => set({ duration })} />
        </>}
        {host && <Stepper label="Dificultad" hint="Puntería de los bots y prisa de los pedidos" values={DIFF} value={s.difficulty} onChange={(difficulty) => set({ difficulty })} />}
      </section>
    </div></div>

    <div className="dock">
      {!ready ? <Btn cls="hot" onClick={onCalibrate}>{SCREEN ? 'Enlazar mi móvil' : 'Preparar mi mando'}</Btn>
        : host ? <><Btn cls="line" onClick={onCalibrate}>Calentar</Btn><Btn cls="hot" onClick={() => socket.emit('start', {})} disabled={pending.length > 0}>{pending.length ? `Falta ${pending[0].name}${pending.length > 1 ? ` y ${pending.length - 1} más` : ''}` : 'Empezar'}</Btn></>
          : <><Btn cls="line sm" onClick={onCalibrate}>Calentar</Btn><p>Empieza {room.players.find((p) => p.id === room.hostId)?.name}</p></>}
    </div>

    {big && <div className="sheet" onClick={() => setBig(false)}><div style={{ justifyItems: 'center', textAlign: 'center' }}><p className="code">{room.code}</p><div className="qr" style={{ width: 'min(74cqw, 62cqh)', height: 'min(74cqw, 62cqh)', padding: 16 }} dangerouslySetInnerHTML={{ __html: qr }} /><Btn onClick={() => setBig(false)}>Cerrar</Btn></div></div>}
    {edit && <div className="sheet"><div><h2>Tu jugador</h2>
      <FacePick look={me.look} color={me.color} onPick={(look) => { setPrefs({ look }); socket.emit('profile', { look }); }} />
      <label className="field"><span>Nombre</span><input defaultValue={me.name} maxLength={14} onBlur={(e) => { const name = e.target.value.trim(); if (name) { setPrefs({ name }); socket.emit('profile', { name }); } }} /></label>
      <div className="field"><span>Color</span><Swatches value={me.color} taken={room.players.filter((p) => p !== me).map((p) => p.color)} onPick={(color) => { setPrefs({ color }); socket.emit('profile', { color }); }} /></div>
      {gyro.source && <p className="code-sub">Sensor: {{ fusion: 'fusión giroscopio + acelerómetro', evento: 'orientación del sistema', sim: 'simulador de desarrollo', remoto: 'móvil enlazado' }[gyro.source]}</p>}
      <Btn onClick={() => setEdit(false)}>Hecho</Btn></div></div>}
  </>);
}
let kickT = 0, kickN = '';
/** Dos toques para expulsar: sin diálogos del navegador. */
function confirmKick(n: string) { if (kickN === n && Date.now() - kickT < 2500) { kickN = ''; return true; } kickN = n; kickT = Date.now(); toast(`Toca otra vez para sacar a ${n}`); return false; }
