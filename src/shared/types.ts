/** Contratos compartidos por servidor, cliente y minijuegos. */

export type Ruleset = 'ffa' | 'teams' | 'coop' | 'survival';
export type ModeId = 'quick' | 'championship' | Ruleset | 'custom';
export type Phase = 'lobby' | 'intro' | 'countdown' | 'playing' | 'outro' | 'results' | 'final';
export type SensorState = 'none' | 'gyro' | 'sim';

export const MAX_PLAYERS = 8;
export const COLORS = ['#ff4b3e', '#ffb800', '#14c47a', '#00b6e8', '#8a5bff', '#ff6fb5', '#ff8a1f', '#b6e01a'];
export const TEAM_NAMES = ['Coral', 'Turquesa'];
export const TEAM_COLORS = ['#ff5a4a', '#10c3b6'];

export const RULESET_NAMES: Record<Ruleset, string> = {
  ffa: 'Todos contra todos', teams: 'Equipos', coop: 'Cooperativo', survival: 'Supervivencia',
};
export const MODE_NAMES: Record<ModeId, string> = {
  quick: 'Partida rápida', championship: 'Campeonato', ...RULESET_NAMES, custom: 'Personalizada',
};

export interface GameMeta {
  id: string;
  name: string;
  tagline: string;
  /** Objetivo en una frase, distinto según las reglas. */
  goal: Partial<Record<Ruleset, string>>;
  /** Cómo se maneja: gesto + efecto. */
  controls: { gesture: 'aim' | 'tilt' | 'shake' | 'button'; text: string }[];
  rulesets: Ruleset[];
  defaultRuleset: Ruleset;
  /** Segundos por defecto. */
  duration: number;
  minPlayers: number;
  /** Precio en Puks. Sin precio, es gratis. Basta con que lo tenga el anfitrión. */
  price?: number;
  /** Una elección del anfitrión para este juego (canción, mapa…). Sin elegir, al azar. */
  option?: { label: string; values: { id: string; name: string; text: string }[] };
  /** Nombres propios para las tres dificultades. */
  levels?: [string, string, string];
  /** Rótulos del tráiler, uno por corte. */
  trailer?: string[];
  /** Colores de la tarjeta. */
  theme: { bg: string; fg: string; accent: string };
}

export interface PlayerInfo {
  id: string;
  name: string;
  color: string;
  /** Número del que sale su muñeco (cara, pelo, gafas…). */
  look: number;
  team: 0 | 1;
  bot: boolean;
  connected: boolean;
  sensor: SensorState;
  /** Juega con un ordenador de pantalla y el móvil de mando. */
  screen: boolean;
  /** Mando enlazado ahora mismo (solo si screen). */
  pad: boolean;
}

export interface Settings {
  mode: ModeId;
  /** null = al azar entre los compatibles. */
  gameId: string | null;
  /** Solo en personalizada. */
  ruleset: Ruleset;
  duration: number;
  rounds: number;
  difficulty: 1 | 2 | 3;
  /** Opción elegida por juego. Sin entrada = al azar. */
  options: Record<string, string>;
}

export interface RankRow {
  id: string;
  place: number;
  score: number;
  detail: string;
}
export interface GameResult {
  headline: string;
  /** En cooperativo: si el grupo ha superado la prueba. */
  won?: boolean;
  stars?: 0 | 1 | 2 | 3;
  teamScores?: [number, number];
  ranking: RankRow[];
}
export interface RoundInfo {
  index: number;
  total: number;
  gameId: string;
  ruleset: Ruleset;
  duration: number;
}
export interface Standing { id: string; points: number; gained: number; wins: number }

export interface RoomState {
  code: string;
  hostId: string;
  phase: Phase;
  players: PlayerInfo[];
  settings: Settings;
  /** Juegos que puede usar la sala: los gratis y los del anfitrión. */
  unlocked: string[];
  round: RoundInfo | null;
  result: GameResult | null;
  standings: Standing[];
  /** Milisegundos que quedan de la fase al enviar el mensaje (0 = sin límite). */
  phaseLeft: number;
}

/** x,y en [-1,1] (y hacia arriba), roll en radianes (+ = volante a la derecha). */
export interface PointerInput { x: number; y: number; roll: number; extra: number[] }

/* ---------- Ciclo de vida de un minijuego en el SERVIDOR (autoridad) ---------- */

export interface GamePlayer extends Readonly<PlayerInfo> { input: PointerInput }

export interface ServerCtx {
  /** Opción elegida por el anfitrión, si el juego tiene y no va al azar. */
  option?: string;
  players: GamePlayer[];
  ruleset: Ruleset;
  duration: number;
  difficulty: 1 | 2 | 3;
  /** Evento puntual a todos los móviles (sonidos, explosiones, avisos). */
  emit(type: string, data?: unknown): void;
}

export interface ServerGame {
  /** Inicialización: guardar contexto, crear estructuras. */
  init(ctx: ServerCtx): void;
  /** Preparación: colocar todo para la cuenta atrás. */
  prepare(): void;
  /** Inicio: a partir de aquí cuenta el tiempo. */
  start(): void;
  /** Actualización a 30 Hz. */
  update(dt: number, elapsed: number): void;
  /** Gestión de acciones (botones, sacudidas). Los datos vienen del cliente: validar siempre. */
  action(playerId: string, type: string, data: unknown): void;
  /** Un jugador se desconecta o vuelve. */
  presence(playerId: string, connected: boolean): void;
  /** Estado para pintar, 20 veces por segundo. Compacto. */
  snapshot(): unknown;
  isOver(): boolean;
  /** Finalización: resultado autoritativo. */
  finish(): GameResult;
  /** Liberación de recursos. */
  dispose(): void;
}
export type ServerGameFactory = () => ServerGame;

/** Gente mínima para unas reglas: compitiendo hacen falta al menos dos (valen bots). */
export const needFor = (min: number, r: Ruleset) => (r === 'coop' ? min : Math.max(min, 2));
export const minFor = (g: GameMeta) => Math.min(...g.rulesets.map((r) => needFor(g.minPlayers, r)));
