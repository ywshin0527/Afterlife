/* Effects are synthesised live. Music loops are composed by renderTrack(), rendered ahead of time (tools/film.mjs music) and shipped as files. */
const mtof = m => 440 * 2 ** ( ( m - 69 ) / 12 );
let NOISE; const noise = c => { if ( NOISE ) return NOISE; NOISE = new AudioBuffer( { length: 44100, sampleRate: 44100, numberOfChannels: 1 } ); const d = NOISE.getChannelData( 0 ); for ( let i = 0; i < d.length; i ++ ) d[ i ] = Math.random() * 2 - 1; return NOISE; };
const PL = {};
function pluckBuf( m ) { // Karplus-Strong gayageum string

	if ( PL[ m ] ) return PL[ m ]; const sr = 44100, n = sr * 1.6 | 0, b = new AudioBuffer( { length: n, sampleRate: sr, numberOfChannels: 1 } ), d = b.getChannelData( 0 ), N = Math.round( sr / mtof( m ) ), r = new Float32Array( N );
	let l = 0; for ( let i = 0; i < N; i ++ ) { l = l * 0.35 + ( Math.random() * 2 - 1 ) * 0.65; r[ i ] = l; }
	for ( let i = 0, k = 0; i < n; i ++ ) { const j = ( k + 1 ) % N, v = r[ k ]; d[ i ] = v; r[ k ] = ( r[ k ] * 0.5 + r[ j ] * 0.5 ) * 0.9965; k = j; } return PL[ m ] = b;

}
const env = ( c, o, t, a, pk, d ) => { const g = c.createGain(); g.gain.setValueAtTime( 0.0001, t ); g.gain.linearRampToValueAtTime( pk, t + a ); g.gain.exponentialRampToValueAtTime( 0.0001, t + a + d ); g.connect( o ); return g; };
export const I = {
	pluck( c, o, t, m, v = 0.5, bend = 0 ) { const s = c.createBufferSource(); s.buffer = pluckBuf( m ); if ( bend ) { s.playbackRate.setValueAtTime( 2 ** ( - bend / 12 ), t ); s.playbackRate.linearRampToValueAtTime( 1, t + 0.09 ); } const g = c.createGain(); g.gain.value = v; s.connect( g ).connect( o ); s.start( t ); },
	drum( c, o, t, v = 1, f = 62, d = 0.5 ) { const s = c.createOscillator(); s.frequency.setValueAtTime( f * 2.6, t ); s.frequency.exponentialRampToValueAtTime( f, t + 0.06 ); s.connect( env( c, o, t, 0.002, v, d ) ); s.start( t ); s.stop( t + d + 0.1 ); I.hit( c, o, t, v * 0.35, 900, 0.06 ); },
	hit( c, o, t, v = 0.4, f = 2500, d = 0.08, type = 'bandpass', q = 0.8 ) { const s = c.createBufferSource(); s.buffer = noise(); s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect( b ).connect( env( c, o, t, 0.002, v, d ) ); s.start( t, Math.random() * 0.5 ); s.stop( t + d + 0.1 ); },
	gong( c, o, t, v = 0.4, f = 98, d = 4 ) { [ 1, 1.48, 2.02, 2.71, 3.6 ].forEach( ( k, i ) => { const s = c.createOscillator(); s.frequency.setValueAtTime( f * k * 1.015, t ); s.frequency.linearRampToValueAtTime( f * k, t + 0.5 ); s.connect( env( c, o, t, 0.01 + i * 0.02, v / ( i + 1.4 ), d / ( i * 0.5 + 1 ) ) ); s.start( t ); s.stop( t + d + 0.2 ); } ); },
	flute( c, o, t, m, len, v = 0.13 ) { const s = c.createOscillator(); s.type = 'triangle'; s.frequency.setValueAtTime( mtof( m - 0.7 ), t ); s.frequency.exponentialRampToValueAtTime( mtof( m ), t + 0.12 ); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.3; lg.gain.setValueAtTime( 0, t ); lg.gain.linearRampToValueAtTime( mtof( m ) * 0.014, t + len * 0.7 ); l.connect( lg ).connect( s.frequency ); const g = c.createGain(); g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( v, t + 0.09 ); g.gain.setValueAtTime( v, t + len * 0.7 ); g.gain.linearRampToValueAtTime( 0, t + len ); s.connect( g ).connect( o ); s.start( t ); s.stop( t + len ); l.start( t ); l.stop( t + len ); const n = c.createBufferSource(); n.buffer = noise(); n.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = mtof( m ) * 2; b.Q.value = 5; const ng = c.createGain(); ng.gain.setValueAtTime( v * 0.6, t ); ng.gain.linearRampToValueAtTime( 0, t + len ); n.connect( b ).connect( ng ).connect( o ); n.start( t ); n.stop( t + len ); },
	pad( c, o, t, ms, len, v = 0.05, cut = 700 ) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime( cut * 0.4, t ); f.frequency.linearRampToValueAtTime( cut, t + len * 0.5 ); f.frequency.linearRampToValueAtTime( cut * 0.4, t + len ); const g = c.createGain(); g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( v, t + Math.min( 1.2, len * 0.3 ) ); g.gain.setValueAtTime( v, t + len * 0.75 ); g.gain.linearRampToValueAtTime( 0, t + len ); f.connect( g ).connect( o ); for ( const m of ms ) for ( const d of [ - 0.08, 0.08 ] ) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = mtof( m + d ); s.connect( f ); s.start( t ); s.stop( t + len ); } },
	bass( c, o, t, m, len, v = 0.22 ) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = mtof( m ); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime( 900, t ); f.frequency.exponentialRampToValueAtTime( 130, t + len ); s.connect( f ).connect( env( c, o, t, 0.005, v, len ) ); s.start( t ); s.stop( t + len + 0.1 ); },
};
export function bus( c, out, wet = 0.25 ) { const m = c.createGain(), comp = c.createDynamicsCompressor(); comp.threshold.value = - 14; comp.ratio.value = 5; m.connect( comp ).connect( out ); const sr = c.sampleRate, len = sr * 2.2 | 0, ir = new AudioBuffer( { length: len, sampleRate: sr, /* a convolver only accepts its context's own rate; phones run at 48 kHz */ numberOfChannels: 2 } ); for ( let k = 0; k < 2; k ++ ) { const d = ir.getChannelData( k ); for ( let i = 0; i < len; i ++ ) d[ i ] = ( Math.random() * 2 - 1 ) * ( 1 - i / len ) ** 3.2; } const cv = c.createConvolver(); cv.buffer = ir; const g = c.createGain(); g.gain.value = wet; m.connect( cv ).connect( g ).connect( comp ); return m; }

const SC = [ 0, 3, 5, 7, 10 ]; // 계면조-like minor pentatonic
const seeded = s => () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
const TRACKS = { hub: { bpm: 66, root: 50, seed: 11, drums: 0, seq: 0, fl: 1 }, river: { bpm: 108, root: 50, seed: 23, drums: 1, seq: 1, fl: 1 }, fire: { bpm: 122, root: 48, seed: 41, drums: 2, seq: 1, fl: 0 }, court: { bpm: 126, root: 53, seed: 77, drums: 2, seq: 1, fl: 1 }, boss: { bpm: 146, root: 45, seed: 97, drums: 3, seq: 2, fl: 1 } };
const loopLen = k => 1920 / TRACKS[ k ].bpm; // 8 bars of 12/8
export const TRACK_NAMES = Object.keys( TRACKS );
/** one loop plus half a second of its own beginning, so playback can loop inside the file regardless of codec padding */
export async function renderTrack( k ) {

	const T = TRACKS[ k ], R = seeded( T.seed ), b = 60 / T.bpm / 3, bars = 8, L = bars * 12 * b, c = new OfflineAudioContext( 2, Math.ceil( L * 2 * 44100 ), 44100 ), o = bus( c, c.destination, T.drums ? 0.2 : 0.5 );
	const motif = Array.from( { length: 24 }, () => R() < ( T.seq ? 0.62 : 0.3 ) ? R() * 9 | 0 : - 1 ), mel = Array.from( { length: 8 }, () => 3 + ( R() * 6 | 0 ) ), prog = [ 0, 0, 3, 5, 0, 7, 3, 5 ], n = i => T.root + SC[ ( ( i % 5 ) + 5 ) % 5 ] + 12 * Math.floor( i / 5 );
	for ( let p = 0; p < 2; p ++ ) for ( let r = 0; r < bars; r ++ ) {

		const t = p * L + r * 12 * b, ro = T.root + prog[ r ];
		I.pad( c, o, t, [ ro, ro + 7, ro + 12 ], 12 * b * 1.05, T.drums ? 0.035 : 0.055, T.drums > 2 ? 1300 : 700 );
		if ( T.drums ) { // 자진모리 pattern in 12/8

			[ [ 0, 1 ], [ 3, 0.45 ], [ 5, 0.4 ], [ 6, 0.85 ], [ 9, 0.5 ], [ 10, 0.35 ] ].forEach( ( [ i, v ] ) => I.drum( c, o, t + i * b, v * 0.62, i % 6 ? 92 : 56, 0.3 ) );
			for ( let i = 0; i < 12; i ++ ) if ( T.drums > 1 || i % 3 === 0 ) I.hit( c, o, t + i * b, i % 3 ? 0.05 : 0.11, 6500, 0.04 );
			for ( let i = 0; i < 12; i += T.drums > 2 ? 1.5 : 3 ) I.bass( c, o, t + i * b, ro - 12 + ( i === 9 ? 7 : 0 ), b * 1.6, 0.2 );
			if ( T.drums > 2 ) for ( const i of [ 3, 9 ] ) I.hit( c, o, t + i * b, 0.3, 1700, 0.13 );
			if ( r === 7 ) for ( let i = 6; i < 12; i ++ ) I.drum( c, o, t + i * b, 0.25 + i * 0.03, 110 + i * 6, 0.18 );

		}
		for ( let i = 0; i < 12; i ++ ) { const q = motif[ ( r % 2 ) * 12 + i ]; if ( q >= 0 ) I.pluck( c, o, t + i * b, n( q + ( r === 5 ? 2 : 0 ) ) + 12, T.seq ? 0.34 : 0.5, R() < 0.25 ? 2 : 0 ); }
		if ( T.fl && r % 4 > 1 || ! T.drums ) { I.flute( c, o, t, n( mel[ r ] ) + 12, 7 * b, 0.1 ); I.flute( c, o, t + 7 * b, n( mel[ ( r + 3 ) % 8 ] ) + 12, 5 * b, 0.09 ); }
		if ( r % 4 === 0 ) I.gong( c, o, t, 0.2, mtof( T.root - 5 ), 4 );

	}
	const full = await c.startRendering(), s = Math.floor( L * 44100 ), N = s + 22050, out = new AudioBuffer( { length: N, sampleRate: 44100, numberOfChannels: 2 } );
	for ( let k = 0; k < 2; k ++ ) { const d = full.getChannelData( k ), q = out.getChannelData( k ); for ( let i = 0; i < N; i ++ ) q[ i ] = d[ s + i % s ] * 0.8; } return out;

}

export class Sound {

	constructor() { this.tracks = {}; this.last = {}; this.muted = false; }
	/** never throws and never waits: the game must start even where sound cannot */
	init() { try { this.open(); } catch ( e ) { console.warn( 'sound off', e ); this.ctx = this.out = null; } }
	open() { if ( this.ctx ) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if ( ! C ) return; this.ctx = new C(); this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; this.out.connect( this.ctx.destination ); this.sfx = bus( this.ctx, this.out, 0.12 ); this.mus = this.ctx.createGain(); this.mus.gain.value = 0.55; this.mus.connect( this.out ); }
	async load() { if ( this.ctx ) await Promise.all( TRACK_NAMES.map( async k => { try { this.tracks[ k ] = await this.ctx.decodeAudioData( await ( await fetch( `music/${ k }.mp3` ) ).arrayBuffer() ); if ( this.want === k ) { this.want = null; this.music( k ); } } catch { /* sound is optional */ } } ) ); this.ready = true; }
	music( k ) { if ( k === this.want ) return; this.want = k; if ( ! this.ctx ) return; const t = this.ctx.currentTime; if ( this.cur ) { const c = this.cur; c.g.gain.cancelScheduledValues( t ); c.g.gain.setTargetAtTime( 0, t, 0.5 ); c.s.stop( t + 2.5 ); this.cur = null; } if ( ! k || ! this.tracks[ k ] ) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.tracks[ k ]; s.loop = true; s.loopStart = 0.1; s.loopEnd = 0.1 + loopLen( k ); g.gain.value = 0; g.gain.setTargetAtTime( 1, t + 0.2, 0.6 ); s.connect( g ).connect( this.mus ); s.start( t ); this.cur = { s, g }; }
	mute( m ) { this.muted = m; if ( this.out ) this.out.gain.setTargetAtTime( m ? 0 : 0.8, this.ctx.currentTime, 0.05 ); }
	play( n, v = 1 ) {

		const c = this.ctx; if ( ! c || this.muted || c.state !== 'running' ) return; const t = c.currentTime; if ( t - ( this.last[ n ] || 0 ) < 0.045 ) return; this.last[ n ] = t; const o = this.sfx, r = 0.92 + Math.random() * 0.16;
		const sweep = ( a, b, d, g, type = 'sine' ) => { const s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime( a * r, t ); s.frequency.exponentialRampToValueAtTime( b, t + d ); s.connect( env( c, o, t, 0.004, g * v, d ) ); s.start( t ); s.stop( t + d + 0.1 ); };
		switch ( n ) {

			case 'swing': I.hit( c, o, t, 0.22 * v, 1500 * r, 0.13, 'bandpass', 1.6 ); break;
			case 'heavy': I.hit( c, o, t, 0.35 * v, 700 * r, 0.24, 'bandpass', 1.2 ); break;
			case 'hit': I.hit( c, o, t, 0.4 * v, 2600 * r, 0.07 ); sweep( 220, 70, 0.1, 0.4 ); break;
			case 'crit': I.hit( c, o, t, 0.5, 4200, 0.12 ); sweep( 900, 120, 0.16, 0.35, 'triangle' ); break;
			case 'dash': I.hit( c, o, t, 0.28, 900, 0.2, 'highpass' ); break;
			case 'hurt': sweep( 300, 60, 0.25, 0.6, 'sawtooth' ); I.hit( c, o, t, 0.4, 500, 0.2 ); break;
			case 'boom': I.drum( c, o, t, 0.95 * v, 42, 0.7 ); I.hit( c, o, t, 0.5 * v, 300, 0.45, 'lowpass' ); break;
			case 'shoot': sweep( 900, 260, 0.16, 0.16, 'triangle' ); break;
			case 'cast': sweep( 300, 1300, 0.2, 0.2, 'triangle' ); break;
			case 'zap': sweep( 2400, 180, 0.14, 0.16, 'square' ); I.hit( c, o, t, 0.2, 5200, 0.1 ); break;
			case 'die': I.hit( c, o, t, 0.4, 900, 0.35 ); sweep( 420, 45, 0.4, 0.3, 'triangle' ); break;
			case 'pick': [ 74, 77, 81, 86 ].forEach( ( m, i ) => I.pluck( c, o, t + i * 0.07, m, 0.6 ) ); break;
			case 'coin': I.pluck( c, o, t, 93, 0.35 ); break;
			case 'ui': I.pluck( c, o, t, 81, 0.35 ); break;
			case 'door': I.gong( c, o, t, 0.35, 130, 2 ); break;
			case 'gong': I.gong( c, o, t, 0.7, 72, 5 ); I.drum( c, o, t, 0.9, 45, 1 ); break;
			case 'roar': sweep( 150, 45, 1.1, 0.6, 'sawtooth' ); I.hit( c, o, t, 0.55, 260, 1.2, 'lowpass' ); break;
			case 'warn': sweep( 620, 610, 0.12, 0.09, 'square' ); break;

		}

	}

}
