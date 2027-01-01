import { useState } from 'react';
import { COLORS } from '../../shared/types.ts';
import { sfx } from '../audio.ts';
import { Face } from '../Face.tsx';
import { enter } from '../net.ts';
import { prefs, setPrefs } from '../prefs.ts';
import { SCREEN } from '../role.ts';
import { Btn } from '../ui.tsx';

export const Swatches = (p: { value: string; taken?: string[]; onPick(c: string): void }) => (
  <div className="swatches" role="radiogroup" aria-label="Tu color">
    {COLORS.map((c, i) => <button type="button" key={c} role="radio" aria-checked={p.value === c} aria-label={`Color ${i + 1}`} disabled={p.taken?.includes(c)} style={{ ['--c' as string]: c }} onClick={() => p.onPick(c)}><i /></button>)}
  </div>
);

/** Tu muñeco: cada toque saca otra cara. */
export function FacePick({ look, color, onPick }: { look: number; color: string; onPick(n: number): void }) {
  return <button type="button" className="pickface" aria-label="Cambiar de cara" onClick={() => { sfx('grab'); onPick(Math.floor(Math.random() * 9999)); }}><Face key={look} look={look} color={color} mood="feliz" size={92} /><span>Otra cara</span></button>;
}

export function Home() {
  const invited = (new URLSearchParams(location.search).get('sala') ?? '').toUpperCase().slice(0, 4);
  const [name, setName] = useState(prefs.name || (new URLSearchParams(location.search).get('nombre') ?? '').slice(0, 14)), [color, setColor] = useState(prefs.color), [look, setLook] = useState(prefs.look), [code, setCode] = useState(invited);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async (create: boolean) => {
    if (!name.trim()) return setErr('Ponte un nombre para que te reconozcan');
    if (!create && code.trim().length !== 4) return setErr('El código tiene 4 letras');
    setBusy(true); setErr(''); setPrefs({ name: name.trim(), color, look });
    const e = await enter(create ? { create } : { code }); setBusy(false);
    if (e) setErr(e);
  };
  const join = (
    <form className="join" onSubmit={(e) => { e.preventDefault(); go(false); }}>
      <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="Código de sala" aria-label="Código de sala" autoCapitalize="characters" autoComplete="off" autoCorrect="off" />
      <button className={`btn ${invited ? 'hot' : ''}`} disabled={busy}>Entrar</button>
    </form>
  );
  return (
    <div className="scroll"><div className="home">
      <div>
        <h1 className="logo" aria-label="Puntero Party"><span aria-hidden>PUNTER<i className="ring" /></span><span aria-hidden>PARTY</span></h1>
        <p className="lead">{SCREEN ? 'Este ordenador será tu pantalla y tu móvil, el mando. Los demás pueden jugar en su móvil o en otro ordenador.' : 'Mueve el móvil, mueve el puntero. Juegos de fiesta para hasta 8, cada uno en su pantalla.'}</p>
      </div>
      <div className="go">
        <div className="me"><FacePick look={look} color={color} onPick={setLook} />
        <label className="field"><span>Tu nombre</span><input value={name} maxLength={14} onChange={(e) => setName(e.target.value)} placeholder="Cómo te llaman" autoComplete="nickname" enterKeyHint="done" /></label></div>
        <div className="field"><span>Tu color</span><Swatches value={color} onPick={setColor} /></div>
        {err && <div className="err" role="alert">{err}</div>}
        {invited ? join : <Btn cls="hot" disabled={busy} onClick={() => go(true)}>Crear sala</Btn>}
        {invited ? <Btn cls="line" disabled={busy} onClick={() => go(true)}>Crear otra sala</Btn> : join}
      </div>
      <p className="house"><i className="ros" />Un juego de La Placeta</p>
    </div></div>
  );
}
