import { useEffect, useRef, useState } from 'react';
import { RULESET_NAMES, TEAM_COLORS, type RoomState } from '../../shared/types.ts';
import { buzz, hurryMusic, playAmbience, playMusic, sfx } from '../audio.ts';
import { count, finished, track } from '../album.ts';
import { gyro } from '../gyro.ts';
import { gameMeta, loadClient, type ClientGame } from '../kit.ts';
import { net, socket, toast } from '../net.ts';
import { SCREEN } from '../role.ts';
import { prefs } from '../prefs.ts';
import { keepAwake, viewSize } from '../stage.ts';
import { Face } from '../Face.tsx';
import { addPuks, RATES, type Gain } from '../puks.ts';
import { Puk } from './Shop.tsx';
import { Petals } from '../Bloom.tsx';
import { Btn, Icon, IconBtn } from '../ui.tsx';

const secsLeft = () => Math.max(0, (net.phaseEndsAt - performance.now()) / 1000);

/** Monta el minijuego de la ronda y le da su ciclo de vida. */
function GameHost({ room }: { room: RoomState }) {
  const view = useRef<HTMLDivElement>(null), hud = useRef<HTMLDivElement>(null), deck = useRef<HTMLDivElement>(null), game = useRef<ClientGame | null>(null), phase = useRef(room.phase);
  const r = room.round!;
  useEffect(() => {
    let dead = false, raf = 0, sent = 0, last = performance.now(), extra: number[] = [], left = r.duration;
    const offs: (() => void)[] = [], queue: [string, any[]][] = [];
    const call = (k: 'snapshot' | 'event', ...a: any[]) => { const g = game.current; if (g) (g[k] as any)(...a); else if (k === 'snapshot') queue[0] = [k, a]; };
    const onS = (s: unknown, l: number) => {
      // Últimos segundos: tictac y música más rápida.
      if (phase.current === 'playing' && l < 15 && l > 0) { hurryMusic(true); if (l <= 10 && Math.ceil(l) !== Math.ceil(left)) sfx('hurry', { rate: l < 4 ? 1.25 : 1 }); }
      left = l; call('snapshot', s); }, onE = (t: string, d: unknown) => { call('event', t, d); track(r.gameId, t, d, net.me); };
    socket.on('s', onS); socket.on('ev', onE);
    (async () => {
      const g = (await loadClient(r.gameId))(); if (dead) return;
      await g.init({
        view: view.current!, hud: hud.current!, deck: deck.current!, size: viewSize, meId: net.me, round: r, pointer: gyro.out,
        players: () => net.room?.players ?? [], player: (id) => net.room?.players.find((p) => p.id === id),
        timeLeft: () => left, act: (t, d) => { if (phase.current === 'playing') socket.emit('act', t, d); }, setExtra: (v) => { extra = v; },
        onShake: (f) => offs.push(gyro.onShake(f)), sfx, buzz,
        lowQuality: prefs.quality === 'baja' || (prefs.quality === 'auto' && (navigator.hardwareConcurrency ?? 4) <= 4),
      });
      if (dead) { g.dispose(); return; }
      game.current = g; queue.forEach(([k, a]) => (g as any)[k](...a));
      playAmbience(g.ambience ?? null);
      if (phase.current === 'playing') { g.start(); playMusic(g.music ?? null); }
      socket.emit('loaded');
      const size = () => { const { w, h } = viewSize(); g.resize(w, h); };
      window.addEventListener('stage', size); offs.push(() => window.removeEventListener('stage', size));
      const frame = (t: number) => {
        raf = requestAnimationFrame(frame); const dt = Math.min(0.1, (t - last) / 1000); last = t;
        g.update(dt, t / 1000);
        if (t - sent > 32) { sent = t; const o = gyro.out, q = (v: number) => Math.round(v * 1000) / 1000; socket.volatile.emit('in', [q(o.x), q(o.y), q(o.roll), ...extra]); }
      };
      raf = requestAnimationFrame(frame);
    })().catch((e) => { console.error(e); net.notice = 'No se ha podido cargar el juego. Recarga la página.'; });
    keepAwake(true); playMusic(null);
    return () => { dead = true; cancelAnimationFrame(raf); socket.off('s', onS); socket.off('ev', onE); offs.forEach((f) => f()); playMusic(null); playAmbience(null); game.current?.dispose(); game.current = null; keepAwake(false); };
  }, [r.gameId, r.index]);
  useEffect(() => {
    phase.current = room.phase;
    if (room.phase === 'playing') { game.current?.start(); playMusic(game.current?.music ?? null); sfx('go'); }
    if (room.phase === 'outro') { game.current?.finish(); playMusic(null); sfx('whistle'); buzz([80, 60, 80]); }
  }, [room.phase]);
  return <div className="play"><div className="view" ref={view} /><div className="hud" ref={hud} /><div className="deck" ref={deck} /></div>;
}

function Count() {
  const [n, set] = useState(Math.ceil(secsLeft()));
  useEffect(() => { const i = setInterval(() => set(Math.min(3, Math.ceil(secsLeft()))), 60); return () => clearInterval(i); }, []);
  useEffect(() => { if (n > 0) { sfx('tick'); buzz(20); } }, [n]);
  return <div className="veil count onview"><i className="ros" key={`r${n}`} /><span key={n}>{n || ''}</span></div>;
}

function Intro({ room }: { room: RoomState }) {
  const r = room.round!, g = gameMeta(r.gameId), me = room.players.find((p) => p.id === net.me);
  return (
    <div className="veil intro" style={{ ['--bg' as string]: g.theme.bg, ['--fg' as string]: g.theme.fg, ['--accent' as string]: g.theme.accent }}><div className="intro-in">
      <div><p className="tag">{r.total > 1 ? `Prueba ${r.index + 1} de ${r.total}, ${RULESET_NAMES[r.ruleset].toLowerCase()}` : RULESET_NAMES[r.ruleset]}</p><h2>{g.name}</h2><p className="goal">{g.goal[r.ruleset]}</p>
        <p className="load">{r.ruleset === 'teams' && me ? <span style={{ background: TEAM_COLORS[me.team], color: '#fff', padding: '5px 11px', borderRadius: 9 }}>Vas con {me.team ? 'Turquesa' : 'Coral'}</span> : <><i className="ros spin" /> Empieza en cuanto estéis todos</>}</p></div>
      <div className="gang">{room.players.map((p, i) => <span key={p.id} style={{ animationDelay: `${i * -0.13}s` }}><Face look={p.look} color={p.color} size={62} mood={p.id === net.me ? 'guiño' : 'feliz'} /></span>)}</div>
      <div className="how">{g.controls.map((c) => <div key={c.text}>{Icon[c.gesture]}<span>{c.text}</span></div>)}</div>
    </div></div>);
}

function Results({ room }: { room: RoomState }) {
  const r = room.round!, res = room.result!, host = room.hostId === net.me, champ = r.total > 1, coop = r.ruleset === 'coop', mine = res.ranking.find((x) => x.id === net.me);
  const good = coop ? res.won : mine?.place === 1, [left, setLeft] = useState(Math.ceil(secsLeft())), [tab, setTab] = useState<'prueba' | 'general'>('prueba');
  const [gains, setGains] = useState<Gain[]>([]);
  useEffect(() => { setGains(finished(r, res, net.me)); setTimeout(() => sfx('coin'), 900); sfx(good ? 'win' : coop ? 'lose' : 'bell'); const i = setInterval(() => setLeft(Math.ceil(secsLeft())), 250), j = champ ? setTimeout(() => setTab('general'), 5000) : 0, stars = [1, 2, 3].filter((n) => n <= (res.stars ?? 0)).map((n) => setTimeout(() => sfx('star', { rate: 0.9 + n * 0.12 }), 300 + n * 250)); return () => { clearInterval(i); clearTimeout(j); stars.forEach(clearTimeout); }; }, []);
  const who = (id: string) => room.players.find((p) => p.id === id);
  const rows = tab === 'prueba' ? res.ranking.map((x) => ({ id: x.id, pos: x.place, detail: x.detail, val: x.score, plus: 0 })) : room.standings.map((x, i) => ({ id: x.id, pos: i + 1, detail: '', val: x.points, plus: x.gained }));
  return (
    <div className="veil results"><div className="sky" /><div className="res" style={{ position: 'relative' }}>
      <div>
        {coop && <div className="stars">{[1, 2, 3].map((n) => <span key={n} style={{ display: 'contents' }}><svg viewBox="0 0 24 24" className={n <= (res.stars ?? 0) ? 'on' : ''} style={{ animationDelay: `${0.3 + n * 0.25}s` }}>{Icon.star.props.children}</svg></span>)}</div>}
        {res.teamScores && <div className="vs">{res.teamScores.map((v, i) => <b key={i} style={{ background: TEAM_COLORS[i] }}>{v}</b>)}</div>}
        <h2>{res.headline}</h2>
        <p className="sub">{champ ? `Prueba ${r.index + 1} de ${r.total}. ` : ''}{host ? '' : `Sigue en ${left} s`}</p>
        {gains.length > 0 && <div className="gains"><Puk size={34} /><strong>+{gains.reduce((a, g) => a + g.n, 0)} Puks</strong><small>{gains.map((g) => `${g.why} ${g.n}`).join(', ')}</small></div>}
        <div className="row">
          {host && <Btn cls="hot" onClick={() => socket.emit('next')}>{r.index + 1 < r.total ? 'Siguiente prueba' : champ ? 'Ver el podio' : 'Volver a la sala'} ({left})</Btn>}
          {champ && <Btn cls="line" onClick={() => setTab(tab === 'prueba' ? 'general' : 'prueba')}>{tab === 'prueba' ? 'Ver general' : 'Ver prueba'}</Btn>}
        </div>
      </div>
      <div className="table" key={tab}>{rows.map((x, i) => { const p = who(x.id); return (
        <div key={x.id} className={`tr ${x.id === net.me ? 'me' : ''} ${x.pos === 1 ? 'first' : ''}`} style={{ ['--c' as string]: p?.color ?? '#999', animationDelay: `${i * 0.07}s` }}><span className="pos">{x.pos}</span>{p ? <Face look={p.look} color={p.color} size={34} mood={x.pos === 1 ? 'feliz' : i === rows.length - 1 ? 'triste' : 'bien'} /> : <i />}<strong>{p?.name ?? 'Se fue'}</strong><small>{x.detail}</small><b>{x.plus ? <em>+{x.plus}</em> : null}{x.val}</b></div>); })}</div>
    </div></div>);
}

function Final({ room }: { room: RoomState }) {
  const top = room.standings.slice(0, 3), who = (id: string) => room.players.find((p) => p.id === id), host = room.hostId === net.me;
  useEffect(() => { if (top[0]?.id === net.me) { count('campeonatos'); addPuks(RATES.campeonato); } sfx('podium'); const t = setTimeout(() => sfx('win'), 1000); buzz([60, 40, 60, 40, 160]); return () => clearTimeout(t); }, []);
  return (
    <div className="veil results"><div className="sky" /><Petals /><div className="res" style={{ position: 'relative' }}>
      <div><h2>{who(top[0]?.id)?.name ?? 'Alguien'} gana el campeonato</h2><p className="sub">{room.round?.total} pruebas, {top[0]?.points} puntos.</p>
        <div className="table" style={{ marginTop: 16 }}>{room.standings.slice(3).map((s, i) => <div key={s.id} className={`tr ${s.id === net.me ? 'me' : ''}`} style={{ ['--c' as string]: who(s.id)?.color ?? '#999' }}><span className="pos">{i + 4}</span>{who(s.id) ? <Face look={who(s.id)!.look} color={who(s.id)!.color} size={34} /> : <i />}<strong>{who(s.id)?.name ?? 'Se fue'}</strong><small /><b>{s.points}</b></div>)}</div>
        <div className="row">{host ? <Btn cls="hot" onClick={() => socket.emit('lobby')}>Volver a la sala</Btn> : <p className="sub">{who(room.hostId)?.name} decide qué viene ahora</p>}</div></div>
      <div className="podium">{[1, 0, 2].map((i) => { const s = top[i]; return s ? <div key={i} style={{ ['--c' as string]: who(s.id)?.color ?? '#999', height: `${[100, 74, 54][i]}%`, animationDelay: `${[0.9, 0.5, 0.1][i]}s` }}>{who(s.id) && <Face cls="top" look={who(s.id)!.look} color={who(s.id)!.color} size={i ? 70 : 92} mood={(['feliz', 'guiño', 'bien'] as const)[i]} />}<b className={i ? '' : 'champ'}>{i + 1}</b><strong>{who(s.id)?.name ?? 'Se fue'}</strong><span>{s.points} pt</span></div> : <span key={i} />; })}</div>
    </div></div>);
}

export function Match({ room, onSettings }: { room: RoomState; onSettings(): void }) {
  const live = ['intro', 'countdown', 'playing', 'outro'].includes(room.phase), [lost, setLost] = useState(gyro.state === 'none' && !SCREEN);
  const wake = async () => { if (!(await gyro.enable())) { gyro.calibrate(); socket.emit('sensor', gyro.state); setLost(false); } else toast('No llega señal. Abre Ajustes del navegador y permite los sensores de movimiento.'); };
  return (<>
    {live && <GameHost room={room} key={`${room.round!.gameId}${room.round!.index}`} />}
    {(room.phase === 'countdown' || room.phase === 'playing') && !lost && <div className="recenter"><button type="button" onPointerDown={() => { gyro.calibrate(); sfx('lock'); buzz(20); }}>Centrar</button><button type="button" onClick={onSettings}>Menú</button></div>}
    {(SCREEN || !['countdown', 'playing'].includes(room.phase)) && <div className={`corner ${SCREEN ? 'tiny' : ''}`}><IconBtn icon={Icon.exit} label="Menú y salir" onClick={onSettings} /></div>}
    {room.phase === 'intro' && <Intro room={room} />}
    {room.phase === 'countdown' && <Count />}
    {room.phase === 'outro' && <div className="veil count word onview"><span>¡Tiempo!</span></div>}
    {room.phase === 'results' && <Results room={room} key={room.round!.index} />}
    {room.phase === 'final' && <Final room={room} />}
    {live && lost && <div className="veil" style={{ background: '#0d1670e6', zIndex: 25, textAlign: 'center' }}><div><h2 style={{ fontSize: 30, marginBottom: 18 }}>Recupera tu mando</h2><Btn cls="hot" onClick={wake}>Activar y centrar</Btn></div></div>}
  </>);
}
