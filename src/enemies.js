import { rnd, clamp, angDiff, damp, pick, THREE } from './core.js';
import { SEG, SEGL } from './chars.js';

/* Each enemy brain is a generator: one `yield` is one frame. Being staggered simply restarts it. */
export const TYPES = {
	dokkaebi: { hp: 62, r: 0.55, sp: 3.7, scale: 0.98, gold: 3, col: 0x5affd8, h: 1.6 }, wraith: { hp: 44, r: 0.45, sp: 3.1, scale: 1.05, gold: 3, col: 0x9ae8ff, h: 2.3 }, archer: { hp: 48, r: 0.45, sp: 3.3, scale: 1.05, gold: 3, col: 0xc080ff, h: 2 },
	yacha: { hp: 85, r: 0.5, sp: 4.6, scale: 1.08, gold: 5, col: 0xff7040, h: 2 }, brute: { hp: 210, r: 0.8, sp: 2.4, scale: 1.18, gold: 9, col: 0xff5a5a, h: 2.5, heavy: true },
	ox: { hp: 1500, r: 1.15, sp: 3.3, scale: 1.65, boss: true, heavy: true, col: 0xff6a2a, h: 3.6 }, imugi: { hp: 2300, r: 1.0, sp: 8, scale: 1, boss: true, heavy: true, col: 0x50ffe8, h: 2.5 }, yeomra: { hp: 3300, r: 0.95, sp: 3.6, scale: 1.7, boss: true, heavy: true, col: 0xff3040, h: 4 },
};
function* wait( e, t, f ) { const T = t; while ( t > 0 ) { t -= e.dt; f && f( 1 - Math.max( 0, t ) / T ); yield; } }
const face = ( e, g, k = 7 ) => { const d = angDiff( e.yaw, Math.atan2( g.pl.x - e.x, g.pl.z - e.z ) ); e.yaw += d * ( 1 - Math.exp( - k * e.dt ) ); };
const dist = ( e, g ) => Math.hypot( g.pl.x - e.x, g.pl.z - e.z );
const aim = ( e, g ) => Math.atan2( g.pl.x - e.x, g.pl.z - e.z );
const go = ( e, a, s ) => { e.x += Math.sin( a ) * s * e.dt; e.z += Math.cos( a ) * s * e.dt; e.moving = s; };
function* seek( e, g, d, T = 9 ) { while ( dist( e, g ) > d && T > 0 ) { T -= e.dt; face( e, g ); go( e, e.yaw + e.side * 0.25, e.T.sp ); yield; } }
function* token( e, g ) { while ( ! g.grab( e ) ) { face( e, g ); const d = dist( e, g ); go( e, aim( e, g ) + e.side * 1.5, e.T.sp * 0.5 ); if ( d < 3 ) go( e, aim( e, g ) + Math.PI, 1.5 ); if ( Math.random() < e.dt * 0.4 ) e.side *= - 1; yield; } }
function* act( e, a, T, f ) { e.act = a; yield* wait( e, T, k => { e.t = k; f && f( k ); } ); }
const circ = ( e, g, x, z, r, T, c ) => { const l = g.fx.circle( x, z, r, T / g.ease( 'sp' ), c ); e.tele.push( l ); return l; };
const lane = ( e, g, a, len, w, T, c ) => { const l = g.fx.lane( e.x, e.z, a, len, w, T / g.ease( 'sp' ), c ); e.tele.push( l ); return l; };

export const BRAIN = {
	* dokkaebi( e, g ) { for ( ;; ) { yield* seek( e, g, 2.3 ); yield* token( e, g ); yield* seek( e, g, 2.3, 1.5 ); const a = e.yaw = aim( e, g ), x = e.x + Math.sin( a ) * 1.6, z = e.z + Math.cos( a ) * 1.6; circ( e, g, x, z, 1.7, 0.62 ); yield* act( e, 'wind', 0.62 ); e.act = 'strike'; g.area( x, z, 1.7, 11 ); g.boom( x, z, 1.7, 0xffb060, 0.12 ); yield* act( e, 'strike', 0.55 ); e.act = null; g.free( e ); yield* wait( e, rnd( 0.4, 1.1 ), () => face( e, g ) ); } },
	* wraith( e, g ) { for ( ;; ) { let T = rnd( 1.1, 2 ); while ( T > 0 ) { T -= e.dt; const d = dist( e, g ); face( e, g ); go( e, e.yaw + ( d < 5 ? 2.6 : d > 8.5 ? 0 : 1.57 ) * e.side, e.T.sp ); yield; } yield* token( e, g ); g.snd.play( 'warn' ); yield* act( e, 'raise', 0.6, () => { face( e, g ); g.fx.spark( e.x + rnd( - 0.5, 0.5 ), 2 + rnd( 0.4 ), e.z + rnd( - 0.5, 0.5 ), 0x80e8ff, 0.4, 0.2 ); } ); const n = e.elite ? 5 : 3; for ( let i = 0; i < n; i ++ ) g.shot( e.x, e.z, e.yaw + ( i - ( n - 1 ) / 2 ) * 0.24, 7, 9, 0x60d8ff, 0.36 ); g.snd.play( 'shoot' ); yield* act( e, 'cast', 0.35 ); e.act = null; g.free( e ); e.side *= - 1; } },
	* archer( e, g ) { for ( ;; ) { let T = rnd( 0.8, 1.6 ); while ( T > 0 ) { T -= e.dt; const d = dist( e, g ); face( e, g ); go( e, e.yaw + ( d < 6 ? 2.9 : d > 10 ? 0 : 1.6 ) * e.side, e.T.sp ); yield; } yield* token( e, g ); const l = lane( e, g, aim( e, g ), 17, 0.45, 0.95, 0xb868ff ); g.snd.play( 'warn' ); yield* act( e, 'draw', 0.7, () => { face( e, g, 9 ); l.m.position.set( e.x, 0.055, e.z ); l.m.rotation.y = e.yaw; } ); yield* wait( e, 0.25 ); g.shot( e.x, e.z, e.yaw, 21, 13, 0xc070ff, 0.34, { arrow: true } ); g.snd.play( 'shoot' ); yield* act( e, 'shoot', 0.4 ); e.act = null; g.free( e ); e.side *= - 1; } },
	* yacha( e, g ) { for ( ;; ) { yield* seek( e, g, 6.5 ); yield* token( e, g ); for ( let n = e.elite ? 2 : 1; n --; ) { const a = e.yaw = aim( e, g ); lane( e, g, a, 8.5, 1.3, 0.55 ); g.snd.play( 'warn' ); yield* act( e, 'crouch', 0.55 ); g.snd.play( 'dash' ); let hit = false; e.act = 'charge'; yield* wait( e, 0.3, () => { go( e, a, 27 ); g.fx.spark( e.x, 0.9, e.z, 0xff6030, 1.3, 0.22 ); if ( ! hit && dist( e, g ) < 1.25 ) hit = g.hitPl( 13, e.x, e.z ); } ); g.fx.slash( e.x, 1, e.z, a, 2.2, 0xff7040 ); if ( ! hit && dist( e, g ) < 2.1 ) g.hitPl( 11, e.x, e.z ); yield* act( e, 'sweep', 0.4 ); } e.act = null; g.free( e ); yield* wait( e, rnd( 0.8, 1.5 ), () => { face( e, g ); go( e, e.yaw + 2.2 * e.side, 2 ); } ); } },
	* brute( e, g ) { for ( ;; ) { yield* seek( e, g, 3.4 ); yield* token( e, g ); const a = e.yaw = aim( e, g ); if ( Math.random() < 0.55 ) { const x = e.x + Math.sin( a ) * 2, z = e.z + Math.cos( a ) * 2; circ( e, g, x, z, 3, 0.95 ); yield* act( e, 'wind', 0.95 ); g.area( x, z, 3, 19 ); g.boom( x, z, 3, 0xff5030, 0.35 ); for ( let i = 0; i < 8; i ++ ) g.shot( x, z, i / 8 * 6.283, 5, 8, 0xff6040, 0.34 ); yield* act( e, 'strike', 0.8 ); } else { circ( e, g, e.x, e.z, 3.3, 0.8 ); yield* act( e, 'windside', 0.8 ); g.area( e.x, e.z, 3.3, 15 ); g.fx.slash( e.x, 1.1, e.z, a, 3.5, 0xff8050, 0.3 ); g.fx.slash( e.x, 1.1, e.z, a + Math.PI, 3.5, 0xff8050, 0.3 ); g.snd.play( 'heavy' ); yield* act( e, 'sweep', 0.6, k => { e.yaw = a + k * 6.283; } ); } e.act = null; g.free( e ); yield* wait( e, rnd( 0.5, 1 ), () => face( e, g ) ); } },

	* ox( e, g ) {

		let last = - 1; for ( ;; ) {

			const P2 = e.hp < e.max * 0.5; if ( P2 && ! e.p2 ) { e.p2 = true; yield* act( e, 'roar', 1.2, k => { if ( k < 0.1 ) g.snd.play( 'roar' ); g.eng.shake = 0.3; } ); g.fx.wave( e.x, e.z, 9, 0xff6020 ); g.summon( 'dokkaebi', 2 ); }
			let m; do m = Math.random() * ( P2 ? 5 : 3 ) | 0; while ( m === last ); last = m; const sp = P2 ? 0.8 : 1;
			if ( m === 0 ) { for ( let n = P2 ? 3 : 2; n --; ) { const a = e.yaw = aim( e, g ); lane( e, g, a, 15, 2.6, 0.75 * sp ); yield* act( e, 'crouch', 0.75 * sp ); g.snd.play( 'roar', 0.5 ); let hit = false, T = 0.62; e.act = 'charge'; while ( T > 0 ) { T -= e.dt; go( e, a, 24 ); g.fx.spark( e.x, 0.4, e.z, 0xff8040, 1.6, 0.3 ); if ( ! hit && dist( e, g ) < 2 ) hit = g.hitPl( 20, e.x, e.z ); if ( e.wall ) { g.boom( e.x, e.z, 2.5, 0xffa060, 0.5 ); T = 0; e.wall = false; } yield; } yield* act( e, 'strike', 0.45 ); } }
			else if ( m === 1 ) { yield* seek( e, g, 4, 2 ); for ( let n = P2 ? 3 : 1; n --; ) { const a = e.yaw = aim( e, g ), x = e.x + Math.sin( a ) * 2.8, z = e.z + Math.cos( a ) * 2.8; circ( e, g, x, z, 3.4, 0.8 * sp ); yield* act( e, 'wind', 0.8 * sp ); g.area( x, z, 3.4, 22 ); g.boom( x, z, 3.4, 0xff6a2a, 0.55 ); const k = P2 ? 14 : 11, o = rnd( 1 ); for ( let i = 0; i < k; i ++ ) g.shot( x, z, o + i / k * 6.283, 6, 10, 0xff7030, 0.42 ); yield* act( e, 'strike', 0.55 ); } }
			else if ( m === 2 ) { yield* seek( e, g, 4, 2 ); circ( e, g, e.x, e.z, 5, 0.85 * sp ); yield* act( e, 'windside', 0.85 * sp ); g.area( e.x, e.z, 5, 20 ); g.snd.play( 'heavy' ); const a = e.yaw; for ( const q of [ 0, 2.1, 4.2 ] ) g.fx.slash( e.x, 1.3, e.z, a + q, 5.2, 0xff7a30, 0.35 ); g.eng.shake = 0.3; yield* act( e, 'sweep', 0.55, k => { e.yaw = a + k * 6.283; } ); }
			else if ( m === 3 ) { e.yaw = aim( e, g ); yield* act( e, 'wind', 0.5 ); g.boom( e.x, e.z, 2.5, 0xff6020, 0.4 ); e.act = 'strike'; const o = aim( e, g ), L = []; for ( let i = 0; i < 6; i ++ ) { const a = o + i / 6 * 6.283; L.push( a ); lane( e, g, a, 18, 1.5, 0.9, 0xff7a20 ); } yield* wait( e, 0.9 ); for ( const a of L ) g.beam( e.x, e.z, a, 18, 0.75, 18, 0xff7a20 ); g.snd.play( 'boom' ); g.eng.shake = 0.5; yield* wait( e, 0.5 ); }
			else { yield* act( e, 'raise', 0.5 ); for ( let i = 0; i < 9; i ++ ) { g.rain( g.pl.x + rnd( - 3.5, 3.5 ), g.pl.z + rnd( - 3.5, 3.5 ), 1.7, 0.85, 15, 0xff7a20 ); yield* wait( e, 0.17 ); } }
			e.act = null; yield* wait( e, P2 ? 0.55 : 0.95, () => face( e, g, 4 ) );

		}

	},

	* imugi( e, g ) {

		const R = g.w.room, wrap = function* ( T, r = 1 ) { while ( T > 0 ) { T -= e.dt; const a = Math.atan2( e.x, e.z ) + e.side * 0.42, tx = Math.sin( a ) * ( R.hx - 1.5 ) * r, tz = Math.cos( a ) * ( R.hz - 1.5 ) * r; e.yaw += clamp( angDiff( e.yaw, Math.atan2( tx - e.x, tz - e.z ) ), - 3.6 * e.dt, 3.6 * e.dt ); go( e, e.yaw, 10.5 ); e.lift = damp( e.lift, 0.9, 3, e.dt ); yield; } };
		for ( ;; ) {

			const P2 = e.hp < e.max * 0.55; if ( P2 && ! e.p2 ) { e.p2 = true; g.snd.play( 'roar' ); g.flash( 0x60fff0 ); g.fx.wave( e.x, e.z, 14, 0x50ffe8, 0.8 ); }
			yield* wrap( rnd( 1.2, 2.2 ) ); const m = Math.random() * ( P2 ? 4 : 3 ) | 0;
			if ( m === 0 ) for ( let n = P2 ? 3 : 2; n --; ) { // lunge
				let T = 0.5; while ( T > 0 ) { T -= e.dt; e.yaw += clamp( angDiff( e.yaw, aim( e, g ) ), - 7 * e.dt, 7 * e.dt ); go( e, e.yaw, 3 ); e.lift = damp( e.lift, 2, 6, e.dt ); yield; } const a = e.yaw = aim( e, g ); lane( e, g, a, 14, 2, 0.5 ); e.jaw = 1; g.snd.play( 'warn' ); yield* wait( e, 0.5 ); g.snd.play( 'roar', 0.6 ); T = 0.55; while ( T > 0 && ! e.wall ) { T -= e.dt; go( e, a, 25 ); e.lift = damp( e.lift, 0.6, 14, e.dt ); g.fx.spark( e.x, 1, e.z, 0x50ffe8, 1.4, 0.3 ); yield; } e.wall = false; e.jaw = 0; }
			else if ( m === 1 ) { let T = 0.7; e.jaw = 1; while ( T > 0 ) { T -= e.dt; e.yaw += clamp( angDiff( e.yaw, aim( e, g ) ), - 5 * e.dt, 5 * e.dt ); e.lift = damp( e.lift, 2.4, 6, e.dt ); g.fx.spark( e.x + Math.sin( e.yaw ), e.lift + 0.6, e.z + Math.cos( e.yaw ), 0x70fff0, 1.5, 0.15 ); yield; } for ( let k = 0; k < ( P2 ? 4 : 3 ); k ++ ) { const a = aim( e, g ); e.yaw = a; for ( let i = - 3; i <= 3; i ++ ) g.shot( e.x + Math.sin( a ), e.z + Math.cos( a ), a + i * 0.2 + ( k % 2 ) * 0.1, 8.5, 11, 0x50ffe0, 0.42 ); g.snd.play( 'shoot' ); yield* wait( e, 0.42 ); } e.jaw = 0; }
			else if ( m === 2 ) { const cx = g.pl.x, cz = g.pl.z; circ( e, g, cx, cz, 4.2, 2.3, 0x30d8c8 ); let a = Math.atan2( e.x - cx, e.z - cz ), T = 2.3; while ( T > 0 ) { T -= e.dt; a += 3.8 * e.dt; const x = cx + Math.sin( a ) * 4.6, z = cz + Math.cos( a ) * 4.6, d = Math.atan2( x - e.x, z - e.z ); e.yaw += angDiff( e.yaw, d ) * Math.min( 1, 9 * e.dt ); go( e, e.yaw, 16 ); e.lift = damp( e.lift, 0.7, 4, e.dt ); yield; } g.area( cx, cz, 4.2, 22 ); g.boom( cx, cz, 4.2, 0x50ffe8, 0.6 ); }
			else { g.snd.play( 'roar', 0.7 ); let T = 3.2, q = 0; const it = wrap( 3.2 ); while ( T > 0 ) { T -= e.dt; q -= e.dt; if ( q < 0 ) { q = 0.24; const f = Math.random() < 0.5; g.rain( f ? g.pl.x + rnd( - 1, 1 ) : rnd( - R.hx, R.hx ), f ? g.pl.z + rnd( - 1, 1 ) : rnd( - R.hz, R.hz ), 1.8, 0.8, 16, 0x9ffff4, true ); } it.next(); yield; } }

		}

	},

	* yeomra( e, g ) {

		let last = - 1; const blink = function* ( x, z ) { g.fx.burst( e.x, 2, e.z, 26, 0xff3040, 7, 0.5 ); g.snd.play( 'dash' ); e.hide = 1; yield* wait( e, 0.28 ); const p = { x, z }; g.w.collide( p, 1.2 ); e.x = p.x; e.z = p.z; e.yaw = aim( e, g ); e.hide = 0; g.fx.burst( e.x, 2, e.z, 26, 0xffc040, 7, 0.5 ); g.fx.wave( e.x, e.z, 2.5, 0xff4050 ); };
		for ( ;; ) {

			const P2 = e.hp < e.max * 0.55; if ( P2 && ! e.p2 ) { e.p2 = true; yield* blink( 0, 0 ); e.guard = true; e.act = 'raise'; e.t = 0; g.ui.banner( '업경대가 열린다', '염라대왕이 진노한다' ); g.snd.play( 'gong' ); for ( let i = 0; i < 26; i ++ ) { for ( let k = 0; k < 4; k ++ ) g.shot( 0, 0, i * 0.19 + k * 1.571, 5.6, 10, 0xff4050, 0.4 ); yield* wait( e, 0.12 ); } e.guard = false; e.act = null; yield* wait( e, 0.8 ); }
			let m; do m = Math.random() * ( P2 ? 6 : 4 ) | 0; while ( m === last ); last = m; const s = P2 ? 0.8 : 1;
			if ( m === 0 ) { for ( let n = P2 ? 4 : 3; n --; ) { const a0 = rnd( 6.283 ); yield* blink( g.pl.x + Math.sin( a0 ) * 3, g.pl.z + Math.cos( a0 ) * 3 ); const a = e.yaw = aim( e, g ); circ( e, g, e.x + Math.sin( a ) * 1.8, e.z + Math.cos( a ) * 1.8, 3, 0.55 * s ); yield* act( e, 'windside', 0.55 * s ); g.area( e.x + Math.sin( a ) * 1.8, e.z + Math.cos( a ) * 1.8, 3, 18 ); g.fx.slash( e.x, 1.6, e.z, a, 5, 0xff3a4a, 0.3 ); g.snd.play( 'heavy' ); yield* act( e, 'sweep', 0.3 ); } }
			else if ( m === 1 ) { yield* act( e, 'raise', 0.45 ); for ( let k = 0; k < ( P2 ? 3 : 2 ); k ++ ) { const L = [], h = Math.random() < 0.5; for ( let i = - 2; i <= 2; i ++ ) { const o = i * 3.6 + rnd( - 0.6, 0.6 ), R = g.w.room, x = h ? - R.hx : g.pl.x + o, z = h ? g.pl.z + o : - R.hz, a = h ? 1.571 : 0; L.push( [ x, z, a ] ); e.tele.push( g.fx.lane( x, z, a, h ? R.hx * 2 : R.hz * 2, 1.5, 0.9 * s / g.ease( 'sp' ), 0xff2040 ) ); } g.snd.play( 'warn' ); yield* wait( e, 0.9 * s ); for ( const [ x, z, a ] of L ) g.beam( x, z, a, 26, 0.75, 17, 0xff2a40 ); g.snd.play( 'boom', 0.7 ); g.eng.shake = 0.35; yield* wait( e, 0.25 ); } }
			else if ( m === 2 ) { yield* act( e, 'raise', 0.4 ); for ( let i = 0; i < ( P2 ? 15 : 10 ); i ++ ) { g.rain( g.pl.x + g.pl.vx * 0.35 + rnd( - 1.4, 1.4 ), g.pl.z + g.pl.vz * 0.35 + rnd( - 1.4, 1.4 ), 1.9, 0.75, 16, 0xffb030 ); yield* wait( e, 0.21 ); } }
			else if ( m === 3 ) { yield* blink( 0, - 2 ); e.act = 'raise'; const d = Math.random() < 0.5 ? 1 : - 1; for ( let i = 0; i < ( P2 ? 30 : 22 ); i ++ ) { for ( let k = 0; k < ( P2 ? 3 : 2 ); k ++ ) g.shot( e.x, e.z, d * i * 0.27 + k * 6.283 / ( P2 ? 3 : 2 ), 6.4, 11, k ? 0xffb030 : 0xff3a50, 0.42 ); if ( i % 3 === 0 ) g.snd.play( 'shoot', 0.6 ); yield* wait( e, 0.09 ); } }
			else if ( m === 4 ) { const a = e.yaw = aim( e, g ); lane( e, g, a, 16, 3, 0.6 ); yield* act( e, 'crouch', 0.6 ); let hit = false; e.act = 'charge'; yield* wait( e, 0.36, () => { go( e, a, 32 ); g.fx.spark( e.x, 1.6, e.z, 0xff3040, 2.2, 0.3 ); if ( ! hit && dist( e, g ) < 2.2 ) hit = g.hitPl( 20, e.x, e.z ); } ); circ( e, g, e.x, e.z, 5, 0.6 ); yield* act( e, 'wind', 0.6 ); g.area( e.x, e.z, 5, 22 ); g.boom( e.x, e.z, 5, 0xff3040, 0.6 ); yield* act( e, 'strike', 0.4 ); }
			else { yield* act( e, 'raise', 0.5 ); g.summon( Math.random() < 0.5 ? 'wraith' : 'yacha', 2 ); yield* wait( e, 0.6 ); }
			e.act = null; yield* wait( e, P2 ? 0.45 : 0.85, () => { face( e, g, 4 ); if ( dist( e, g ) > 5 ) go( e, e.yaw, 3.4 ); } );

		}

	},
};

/** follow-the-leader body for the serpent boss */
export function serpent( e, dt, time ) {

	const s = e.seg ??= Array.from( { length: SEG }, ( _, i ) => new THREE.Vector3( e.x - Math.sin( e.yaw ) * i * SEGL, 0.8, e.z - Math.cos( e.yaw ) * i * SEGL ) ), k = SEGL * 0.92;
	s[ 0 ].set( e.x, e.lift + 0.55 + Math.sin( time * 3 ) * 0.1, e.z );
	for ( let i = 1; i < SEG; i ++ ) { const p = s[ i - 1 ], c = s[ i ]; c.y = damp( c.y, 0.62 * Math.max( 0.25, 1 - i / SEG ) + Math.sin( time * 2.5 - i * 0.6 ) * 0.14 + Math.max( 0, e.lift - i * 0.45 ), 9, dt ); const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, l = Math.hypot( dx, dy, dz ) || 1; c.set( p.x + dx / l * k, p.y + dy / l * k, p.z + dz / l * k ); }
	const b = e.rig.b; for ( let i = 0; i < SEG; i ++ ) { const c = s[ i ], q = s[ Math.max( 0, i - 1 ) ], n = s[ Math.min( SEG - 1, i + 1 ) ], o = b[ 's' + i ]; o.position.copy( c ); if ( i ) o.rotation.set( - Math.atan2( q.y - n.y, Math.hypot( q.x - n.x, q.z - n.z ) ), Math.atan2( q.x - n.x, q.z - n.z ), 0, 'YXZ' ); else o.rotation.set( ( e.lift - 1 ) * 0.12, e.yaw, 0, 'YXZ' ); }
	b.jaw.rotation.x = damp( b.jaw.rotation.x, e.jaw ? 0.8 : 0.3, 10, dt );

}
export { pick };
