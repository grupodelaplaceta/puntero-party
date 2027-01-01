import { useState } from 'react';
import { album, facts, VECINOS } from '../album.ts';
import { sfx } from '../audio.ts';
import { Face } from '../Face.tsx';
import { prefs } from '../prefs.ts';
import { Btn } from '../ui.tsx';

const COL = ['#ff6fb5', '#ffb800', '#14c47a', '#00b6e8', '#8a5bff', '#ff4b3e'];
export function Album({ onClose, onUse }: { onClose(): void; onUse(look: number): void }) {
  const [tab, setTab] = useState<'vecinos' | 'datos'>('vecinos'), [pick, setPick] = useState<number | null>(null), v = pick === null ? null : VECINOS[pick], got = (i: number) => album.got.includes(i), now = (k: string) => Math.floor(album.c[k] ?? 0);
  return (
    <div className="sheet" role="dialog" aria-label="Álbum de vecinos"><div>
      <div className="row between"><h2>Álbum de vecinos</h2><Btn cls="sm" onClick={onClose}>Cerrar</Btn></div>
      <div className="row"><button type="button" className="chip" aria-pressed={tab === 'vecinos'} onClick={() => { sfx('toggle'); setTab('vecinos'); }}>Vecinos {album.got.length}/{VECINOS.length}</button><button type="button" className="chip" aria-pressed={tab === 'datos'} onClick={() => { sfx('toggle'); setTab('datos'); }}>Datos exactos</button></div>
      {tab === 'datos' ? <dl className="facts">{facts().map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl> : <>
        {v && <div className="vec"><Face key={v.id} look={v.look} color={COL[v.id % 6]} mood={got(v.id) ? 'feliz' : 'bien'} size={96} cls={got(v.id) ? '' : 'dark'} /><div><strong>{got(v.id) ? v.name : 'Aún no os conocéis'}</strong><p>{got(v.id) ? v.bio : `${v.task}. Llevas ${Math.min(now(v.key), v.n)} de ${v.n}.`}</p>{got(v.id) && <Btn cls="sm" disabled={prefs.look === v.look} onClick={() => { onUse(v.look); setPick(v.id); }}>{prefs.look === v.look ? 'Es tu cara' : 'Usar esta cara'}</Btn>}</div></div>}
        <div className="vecs">{VECINOS.map((x) => <button type="button" key={x.id} className={`${got(x.id) ? 'got' : ''} ${pick === x.id ? 'sel' : ''}`} aria-label={got(x.id) ? x.name : x.task} onClick={() => { sfx(got(x.id) ? 'target' : 'toggle'); setPick(x.id); }}><Face look={x.look} color={COL[x.id % 6]} size={58} mood={got(x.id) ? 'feliz' : 'bien'} cls={got(x.id) ? '' : 'dark'} /><small>{got(x.id) ? x.name : `${Math.floor(Math.min(1, now(x.key) / x.n) * 100)} %`}</small></button>)}</div></>}
    </div></div>);
}
