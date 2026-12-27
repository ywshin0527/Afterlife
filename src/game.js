import { THREE, G, rnd, clamp, angDiff, damp, pick } from './core.js';
import { makeRig, animate } from './chars.js';
import { World, BIOMES } from './world.js';
import { FX, rgb } from './fx.js';
import { TYPES, BRAIN, serpent } from './enemies.js';
import { DIFF, GODS, WEAPONS, HAMMERS, TALK, BOSS, rollBoons } from './data.js';

const V = new THREE.Vector3(), GK = Object.keys( GODS ), SAVE = 'hwangcheon.v1';
/* per-biome room plan; the last entry is always the boss */
const PLAN = [ [ 'c', 'c', 'c', 'shop', 'ox' ], [ 'c', 'c', 'c', 'shop', 'imugi' ], [ 'c', 'c', 'shop', 'yeomra' ] ];
const MIX = [ [ [ 'dokkaebi', 3 ], [ 'wraith', 2 ] ], [ [ 'dokkaebi', 2 ], [ 'archer', 2 ], [ 'yacha', 3 ], [ 'wraith', 1 ] ], [ [ 'yacha', 2 ], [ 'archer', 2 ], [ 'brute', 2 ], [ 'wraith', 2 ] ] ];
const REW = { heal: [ '桃', '천도복숭아', '#ff9ac0', 0xff9ac0 ], gold: [ '錢', '엽전 꾸러미', '#f0bc50', 0xf0bc50 ], hammer: [ '鐵', '대장간', '#d0d8e8', 0xd0d8e8 ], soul: [ '魂', '떠도는 넋', '#9fd8ff', 0x9fd8ff ], boss: [ '王', '수문장', '#ff4a4a', 0xff4a4a ], shop: [ '商', '저승 장터', '#f0bc50', 0xf0bc50 ], go: [ '門', '길을 나선다', '#ffc070', 0xffc070 ] };
const rewInfo = r => GODS[ r ] ? [ GODS[ r ].glyph, GODS[ r ].name + '의 축복', GODS[ r ].color, GODS[ r ].hex ] : REW[ r ];

export class Game {

	constructor( eng, ui, inp, snd ) {

		this.eng = eng; this.ui = ui; this.inp = inp; this.snd = snd; this.fx = new FX( eng.scene ); this.w = new World( eng.scene );
		this.es = []; this.shots = []; this.rains = []; this.pool = {}; this.rigs = {}; this.time = 0; this.stop = 0; this.slow = 1; this.busy = true; this.items = []; this.tok = new Set(); this.cam = new THREE.Vector3(); this.zoom = 1; this.zoomT = 1; this.focus = null; this.dt = 0;
		this.save = { soul: 0, meta: {}, runs: 0, wins: 0, weapon: 'twin', seen: {} }; try { Object.assign( this.save, JSON.parse( localStorage.getItem( SAVE ) || '{}' ) ); } catch { /* private mode */ }
		this.pl = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, hp: 100, max: 100, r: 0.45 };

	}
	store() { try { localStorage.setItem( SAVE, JSON.stringify( this.save ) ); } catch { /* private mode */ } }

	/** build every pipeline and pooled model behind the loading screen, so nothing compiles mid-fight */
	async prewarm( step ) {

		this.w.build( this.eng, 0, { doors: 2, layout: 1 } );
		const all = [ 'twin', 'glaive', 'bow', 'gangrim', 'dokkaebi', 'wraith', 'archer', 'yacha', 'brute', 'ox', 'imugi', 'yeomra' ];
		for ( let i = 0; i < all.length; i ++ ) { const r = makeRig( all[ i ] ); r.group.position.set( ( i % 4 - 1.5 ) * 3, 0, ( ( i / 4 | 0 ) - 1 ) * 3 ); this.eng.scene.add( r.group ); if ( i < 4 ) this.rigs[ all[ i ] ] = r; else ( this.pool[ all[ i ] ] ??= [] ).push( r ); step( 0.1 + 0.55 * i / all.length ); await new Promise( r => setTimeout( r ) ); }
		for ( const [ n, c ] of [ [ 'dokkaebi', 5 ], [ 'wraith', 4 ], [ 'archer', 4 ], [ 'yacha', 4 ], [ 'brute', 2 ] ] ) for ( let i = 1; i < c; i ++ ) { const r = makeRig( n ); r.group.position.set( i * 2 - 5, 0, 4 ); this.eng.scene.add( r.group ); this.pool[ n ].push( r ); }
		this.fx.slash( 0, 1, 0, 0, 2, 0xffffff ); this.fx.wave( 0, 0, 2, 0xffffff ); this.fx.circle( 0, 0, 2, 1 ); this.fx.lane( 0, 0, 0, 4, 1, 1 ); this.fx.update( 0.01 );
		this.eng.camera.position.set( 0, 20, 16 ); this.eng.camera.lookAt( 0, 0, 0 );
		for ( let i = 0; i < 3; i ++ ) { this.fx.glow.push( 0, 1, 0, 1, 1, 1, 1, 1 ); this.fx.bar.push( 0, 2, 0, 1, 1, 0, 0, 0.5 ); this.fx.flush(); this.eng.render( 0.016 ); await new Promise( requestAnimationFrame ); step( 0.7 + i * 0.1 ); }
		for ( let i = 0; i < 4; i ++ ) this.eng.renderer.initTexture?.( this.w.floors[ i ] );
		for ( const n in this.pool ) for ( const r of this.pool[ n ] ) r.group.visible = false;
		for ( const n in this.rigs ) this.rigs[ n ].group.visible = false;
		this.fx.clear();

	}

	/* ---------- flow ---------- */
	resetPl() {

		const m = this.save.meta, w = this.save.weapon; for ( const k of [ 'twin', 'glaive', 'bow' ] ) this.rigs[ k ].group.visible = k === w;
		this.run = { slot: {}, pass: {}, ham: {}, gold: 0, soul: 0, bi: 0, ri: - 1, n: 0, t: 0, kills: 0, lives: ( m.life || 0 ) + this.diff.lives };
		Object.assign( this.pl, { rig: this.rigs[ w ], W: WEAPONS[ w ], max: 100 + ( m.hp || 0 ) * 10, st: null, combo: 0, comboT: 0, inv: 0, ammo: [], gauge: 0, dead: false, dashN: 0, dashCd: 0, hurtT: 0, act: null, t: 0, vx: 0, vz: 0, kx: 0, kz: 0 } );
		this.pl.hp = this.pl.max; this.pl.dashN = this.maxDash(); this.pl.ammo = this.maxAmmo();

	}
	get diff() { return DIFF[ this.save.diff ] || DIFF.normal; }
	get gentle() { return this.save.diff !== 'hard'; }
	/** difficulty value for the current room, rising through the run */
	ease( k ) { const [ a, b ] = this.diff[ k ]; return a + ( b - a ) * Math.min( 1, Math.max( 0, this.run.n - 1 ) / 11 ); }
	/** each defeat makes the next try 5% softer, up to 40% (not on hard) */
	mercy() { return this.gentle ? Math.min( 0.4, ( this.save.falls || 0 ) * 0.05 ) : 0; }
	P( id ) { return this.run.pass[ id ] || 0; }
	maxDash() { return 1 + ( this.save.meta.dash || 0 ) + this.P( 'dashes' ); }
	maxAmmo() { return 3 + this.P( 'ammo' ); }
	clearRoom() { for ( const e of this.es ) this.release( e ); this.es.length = 0; this.shots.length = 0; this.rains.length = 0; this.items.length = 0; this.tok.clear(); this.fx.clear(); this.waves = null; this.boss = null; this.ui.show( 'boss', false ); this.focus = null; this.zoomT = 1; if ( this.npc ) this.rigs.gangrim.group.visible = false; this.npc = false; }

	async hub() {

		this.busy = true; await this.ui.fade( true ); this.clearRoom(); this.resetPl(); this.mode = 'hub'; this.w.build( this.eng, 3, { hx: 10, hz: 7.5, cut: 3.5, doors: 1 } );
		const g = this.rigs.gangrim.group; g.visible = true; g.position.set( - 5, 0, - 3 ); g.rotation.y = 0.75; this.npc = true; this.w.room.cols.push( [ - 5, - 3, 0.7 ] );
		this.items.push( { x: - 5, z: - 3, r: 2.3, y: 2.6, html: '강림차사', act: '대화', run: () => this.talkHub() }, { x: 5.4, z: - 3.4, r: 2.1, y: 2.2, color: 0x9fd8ff, html: '명경 · 넋 강화', act: '비추기', run: async () => { await this.ui.meta( this.save, () => { this.store(); this.snd.play( 'pick' ); } ); this.resetPl(); }, stay: true } );
		Object.keys( WEAPONS ).forEach( ( k, i ) => this.items.push( { x: - 3 + i * 3, z: 4, r: 1.3, y: 1.5, color: WEAPONS[ k ].color, w: k, html: `${ WEAPONS[ k ].name }<small>${ WEAPONS[ k ].desc }</small>`, act: '무기 들기', stay: true, run: () => { const { x, z } = this.pl; this.save.weapon = k; this.store(); this.resetPl(); this.pl.x = x; this.pl.z = z; this.fx.burst( x, 1, z, 24, WEAPONS[ k ].color, 6 ); this.snd.play( 'pick' ); } } ) );
		Object.assign( this.pl, { x: 0, z: 1, yaw: Math.PI } ); this.doors( [ 'go' ] ); this.snapCam(); this.snd.music( 'hub' ); this.ui.show( 'hud' ); this.hudBoons(); await this.ui.fade( false ); this.ui.banner( '망각의 나루', '忘却津' ); this.busy = false;

	}
	async talkHub() { const L = TALK.hub; await this.say( L[ Math.min( this.save.talk || 0, 1e9 ) % L.length ] ); this.save.talk = ( this.save.talk || 0 ) + 1; this.store(); }
	async say( lines ) { this.busy = true; await this.ui.talk( lines ); this.inp.flush(); this.busy = false; }

	async enter( rew ) {

		if ( this.trans ) return; this.trans = true; this.busy = true; this.snd.play( 'door' ); const R = this.run; await this.ui.fade( true );
		if ( this.mode === 'hub' ) { this.save.runs ++; this.store(); }
		this.mode = 'run'; R.ri ++; R.n ++; if ( R.ri >= PLAN[ R.bi ].length ) { R.bi ++; R.ri = 0; }
		const kind = PLAN[ R.bi ][ R.ri ], boss = kind.length > 4 || kind === 'ox', B = BIOMES[ R.bi ]; this.clearRoom(); this.rew = rew; this.kind = kind;
		this.w.build( this.eng, R.bi, boss ? { hx: 14, hz: 10.5, cut: 5, doors: 1 } : kind === 'shop' ? { hx: 9, hz: 7, cut: 3, doors: 1 } : { hx: rnd( 11, 13.5 ), hz: rnd( 8.5, 10 ), cut: rnd( 3, 5 ), layout: 1 + Math.random() * 4 | 0, doors: 2 } );
		Object.assign( this.pl, { x: 0, z: this.w.room.hz - 1.2, yaw: Math.PI, act: null, st: null, vx: 0, vz: 0, ammo: this.maxAmmo() } ); this.snapCam(); this.snd.music( boss ? 'boss' : B.key );
		await this.ui.fade( false ); this.trans = false; this.inp.flush();
		if ( R.ri === 0 ) this.ui.banner( B.name, B.hanja );
		if ( boss ) return this.bossIntro( kind );
		this.busy = false;
		if ( kind === 'shop' ) this.shop(); else { const p = R.bi * 4 + R.ri, n = 3 + Math.min( 4, p * 0.55 ) | 0; this.waves = [ n, ...( p > 0 ? [ n ] : [] ), ...( p > 5 && ! this.diff.cut ? [ n - 1 ] : [] ) ].map( v => Math.max( 2, v - this.diff.cut - ( this.gentle && p < 3 ? 1 : 0 ) ) ); this.wave(); }

	}
	wave() { const n = this.waves.shift(), M = MIX[ this.run.bi ]; let tot = 0; for ( const m of M ) tot += m[ 1 ]; for ( let i = 0; i < n; i ++ ) { let q = rnd( tot ), t = M[ 0 ][ 0 ]; for ( const m of M ) { q -= m[ 1 ]; if ( q <= 0 ) { t = m[ 0 ]; break; } } this.spawn( t, { elite: this.run.n > 3 && Math.random() < 0.16 + this.run.bi * 0.07, delay: 0.25 + i * 0.12 } ); } }

	async bossIntro( k ) {

		const e = this.spawn( k, { x: 0, z: - 4.5, delay: 0 } ); e.wait = true; this.boss = e; this.focus = e; this.zoomT = 0.62; const seen = this.save.seen[ k ] || 0;
		await new Promise( r => setTimeout( r, 900 ) ); await this.ui.talk( TALK[ k ][ Math.min( seen, 1 ) ] ); this.save.seen[ k ] = seen + 1; this.store();
		this.snd.play( k === 'yeomra' ? 'gong' : 'roar' ); this.eng.shake = 0.5; e.act = 'roar'; e.t = 0; this.ui.banner( BOSS[ k ][ 0 ], BOSS[ k ][ 1 ], 2000 ); this.ui.set( 'bossName', BOSS[ k ][ 0 ] );
		await new Promise( r => setTimeout( r, 1500 ) ); this.focus = null; this.zoomT = k === 'ox' ? 1.12 : 1.22; e.act = null; e.wait = false; this.ui.show( 'boss' ); this.inp.flush(); this.busy = false;

	}

	/* ---------- entities ---------- */
	spawn( type, { x, z, elite = false, delay = 0 } = {} ) {

		const T = TYPES[ type ], P = this.pool[ type ] ??= []; let rig = P.pop(); if ( ! rig ) { rig = makeRig( type ); this.eng.scene.add( rig.group ); }
		if ( x === undefined ) { const p = { x: 0, z: 0 }; for ( let k = 0; k < 12; k ++ ) { p.x = rnd( - this.w.room.hx, this.w.room.hx ); p.z = rnd( - this.w.room.hz, this.w.room.hz * 0.7 ); this.w.collide( p, 1 ); if ( Math.hypot( p.x - this.pl.x, p.z - this.pl.z ) > 5 ) break; } ( { x, z } = p ); }
		const sc = ( T.boss ? 1 : 1 + ( this.run.n - 1 ) * 0.085 ) * this.ease( 'hp' ), e = { type, T, rig, x, z, yaw: Math.atan2( this.pl.x - x, this.pl.z - z ), hp: T.hp * sc, max: T.hp * sc, arm: elite ? T.hp * sc * 0.6 : 0, elite, side: Math.random() < 0.5 ? 1 : - 1, act: null, t: 0, stun: 0, tele: [], dt: 0, flash: 0, burn: 0, burnT: 0, chill: 0, chillT: 0, kx: 0, kz: 0, sp: 0, lift: 1, born: T.boss ? 0 : 0.55 + delay, r: T.r, moving: 0 };
		e.armMax = e.arm; rig.group.visible = T.boss; rig.group.scale.setScalar( T.scale * ( elite ? 1.18 : 1 ) ); rig.u.dissolve = 0; rig.u.tint.set( elite ? 0xffc030 : 0x60c8ff ); rig.u.tintA = 0; e.brain = BRAIN[ type ]( e, this ); if ( ! T.boss ) this.fx.circle( x, z, 1, e.born, 0x9a60ff ); this.es.push( e ); this.animE( e, 0.016 ); return e;

	}
	summon( t, n ) { for ( let i = 0; i < n && this.es.length < 9; i ++ ) this.spawn( t, { delay: i * 0.15 } ); }
	release( e ) { for ( const l of e.tele ) this.fx.cancel( l ); e.rig.group.visible = false; this.pool[ e.type ].push( e.rig ); }
	grab( e ) { if ( this.tok.has( e ) ) return true; if ( this.tok.size >= Math.max( 1, 2 + ( this.run.bi > 0 ) + ( this.run.bi > 1 ) - this.diff.tok - ( this.gentle && this.run.n < 3 ? 1 : 0 ) ) ) return false; this.tok.add( e ); return true; }
	free( e ) { this.tok.delete( e ); }
	shot( x, z, a, sp, dmg, col, size, o = {} ) { if ( this.shots.length > 260 ) return; if ( ! o.mine ) sp *= this.ease( 'sp' ); const c = rgb( col ); this.shots.push( { x, z, vx: Math.sin( a ) * sp, vz: Math.cos( a ) * sp, dmg, c, size, life: o.life || 4, col, ...o } ); }
	area( x, z, r, dmg ) { return Math.hypot( this.pl.x - x, this.pl.z - z ) < r + 0.25 && this.hitPl( dmg, x, z ); }
	beam( x, z, a, len, hw, dmg, col ) { const dx = this.pl.x - x, dz = this.pl.z - z, f = dx * Math.sin( a ) + dz * Math.cos( a ), s = Math.abs( dx * Math.cos( a ) - dz * Math.sin( a ) ); if ( f > 0 && f < len && s < hw + 0.3 ) this.hitPl( dmg, this.pl.x - Math.sin( a ), this.pl.z - Math.cos( a ) ); for ( let i = 0; i < len; i += 0.8 ) { const X = x + Math.sin( a ) * i, Z = z + Math.cos( a ) * i; if ( Math.abs( X ) < this.w.room.hx + 1 && Math.abs( Z ) < this.w.room.hz + 1 ) { const c = rgb( col ); this.fx.spawn( X, 0.3, Z, 0, rnd( 3, 9 ), 0, rnd( 0.25, 0.5 ), rnd( 1, 1.9 ), c[ 0 ], c[ 1 ], c[ 2 ], 3 ); } } }
	rain( x, z, r, T, dmg, col, bolt ) { T /= this.ease( 'sp' ); const p = { x, z }; this.w.collide( p, 0.5, false ); this.fx.circle( p.x, p.z, r, T, col ); this.rains.push( { x: p.x, z: p.z, r, T, t: T, dmg, col, bolt } ); }
	boom( x, z, r, col, sh = 0.2 ) { this.fx.wave( x, z, r * 1.15, col ); this.fx.burst( x, 0.3, z, 18 + r * 5 | 0, col, r * 3.2, 0.5, 0.5, 4 ); this.eng.shake = Math.max( this.eng.shake, sh ); this.snd.play( 'boom', 0.35 + sh ); }
	flash( c ) { const f = document.getElementById( 'flash' ); f.style.background = '#' + c.toString( 16 ).padStart( 6, '0' ); f.animate( [ { opacity: 0.55 }, { opacity: 0 } ], 350 ); }
	scr( x, y, z ) { V.set( x, y, z ).project( this.eng.camera ); return [ ( V.x + 1 ) / 2 * innerWidth, ( 1 - V.y ) / 2 * innerHeight ]; }

	hitPl( dmg, x, z ) {

		const p = this.pl; if ( p.inv > 0 || p.dead || this.busy ) return false; if ( this.god ) dmg = 0; dmg = Math.max( 1, Math.round( dmg * this.ease( 'dmg' ) * ( 1 - this.mercy() ) * ( 1 + this.run.bi * 0.12 ) * Math.max( 0.35, 1 - this.P( 'armor' ) * 0.09 ) ) );
		p.hp -= dmg; p.inv = this.diff.inv; p.hurtT = 1; const a = Math.atan2( p.x - x, p.z - z ); p.kx = Math.sin( a ) * 8; p.kz = Math.cos( a ) * 8; p.gauge = Math.min( 100, p.gauge + 4 ); this.eng.shake = 0.3; this.stop = 0.06; this.snd.play( 'hurt' ); this.fx.burst( p.x, 1, p.z, 12, 0xff3040, 6 ); const [ sx, sy ] = this.scr( p.x, 2.1, p.z ); this.ui.num( sx, sy, '-' + dmg, 'me' );
		if ( p.hp <= 0 ) { if ( this.run.lives > 0 ) { this.run.lives --; p.hp = p.max * 0.5; p.inv = 2; this.shots.length = 0; this.flash( 0xffd080 ); this.fx.wave( p.x, p.z, 8, 0xffc060, 0.7 ); for ( const e of this.es ) this.hurt( e, 40, { kx: e.x - p.x, kz: e.z - p.z, k: 14 } ); this.ui.toast( '혼불이 타올라 되살아났다' ); this.snd.play( 'gong' ); } else this.die(); }
		return true;

	}
	async die() { const p = this.pl; p.hp = 0; p.dead = true; p.act = 'kneel'; this.slow = 0.25; this.busy = true; this.snd.music( null ); this.snd.play( 'gong' ); this.focus = p; this.zoomT = 0.6; await new Promise( r => setTimeout( r, 1900 ) ); this.slow = 1; const R = this.run; this.save.soul += R.soul; this.save.falls = ( this.save.falls || 0 ) + 1; this.store(); this.onEnd( false, R ); }

	/** all damage to enemies goes through here; o.slot looks up the matching boon */
	hurt( e, dmg, o = {} ) {

		if ( e.dying || e.born > 0 || e.hide || e.wait ) return; const p = this.pl, b = o.slot && this.run.slot[ o.slot ], P = id => this.P( id );
		if ( e.guard ) { const [ sx, sy ] = this.scr( e.x, e.T.h, e.z ); if ( Math.random() < 0.3 ) this.ui.num( sx, sy, '무효', 'arm' ); return; }
		let d = dmg * ( 1 + ( this.save.meta.dmg || 0 ) * 0.06 + P( 'dmg' ) * 0.11 ), cr = 0.03 + P( 'critd' ) * 0.07, k = o.k ?? 4;
		if ( b ) { d *= { attack: 1.25, special: 1.3, dash: 1, cast: 1.4 }[ o.slot ]; if ( b.god === 'mountain' ) cr += 0.16 * b.m; if ( b.god === 'water' ) { k = Math.max( 11, k * 2 ); e.slam = 24 * b.m; } if ( b.god === 'fire' ) { e.burn = Math.min( e.burn + 9 * b.m * ( e.burn ? 0.5 : 1 ), 45 * b.m ); e.burnT = 3; } if ( b.god === 'ice' ) { e.chill = Math.min( 5, e.chill + 1 ); e.chillP = 0.28 + 0.08 * b.m; e.chillT = 3; if ( e.chill >= 5 && ! e.T.boss ) { e.stun = 1.3; e.chill = 0; e.brain = null; this.drop( e ); this.fx.burst( e.x, 1, e.z, 16, 0xa8f0ff, 5 ); } } }
		if ( e.chillT > 0 ) d *= 1 + P( 'slowd' ) * 0.18; const crit = ! o.dot && Math.random() < cr; if ( crit ) d *= 3; d = Math.round( d );
		const y = e.T.h * 0.55, [ sx, sy ] = this.scr( e.x + rnd( - 0.4, 0.4 ), e.T.h * ( e.type === 'imugi' ? 1.2 : 1 ), e.z ); this.ui.num( sx, sy, d, crit ? 'crit' : o.dot ? 'dot' : e.arm > 0 ? 'arm' : '' );
		if ( ! o.dot ) { e.flash = e.T.boss ? 0.22 : 0.6; this.fx.burst( e.x, y, e.z, crit ? 16 : 7, b ? GODS[ b.god ].hex : e.T.col, 7, 0.34, 0.35 ); this.snd.play( crit ? 'crit' : 'hit' ); p.gauge = Math.min( 100, p.gauge + ( 1.1 + d * 0.012 ) * ( 1 + P( 'gauge' ) * 0.3 ) ); if ( this.run.ham.vamp && o.slot && Math.random() < 0.04 ) this.heal( 2 ); if ( b && b.god === 'thunder' && ! o.chain ) { let n = 0; for ( const q of this.es ) if ( q !== e && ! q.dying && n < 2 && Math.hypot( q.x - e.x, q.z - e.z ) < 6 ) { n ++; this.fx.bolt( e.x, y, e.z, q.x, 1, q.z, 0xffe860 ); this.hurt( q, 11 * b.m, { chain: 1, k: 1 } ); } if ( ! n ) { this.fx.bolt( e.x, 6, e.z, e.x, y, e.z, 0xffe860 ); this.hurt( e, 11 * b.m, { chain: 1, k: 0 } ); } this.snd.play( 'zap' ); } }
		if ( e.arm > 0 ) { e.arm -= d; if ( e.arm <= 0 ) { this.fx.wave( e.x, e.z, 2.2, 0xffc030 ); this.fx.burst( e.x, y, e.z, 20, 0xffc030, 8 ); e.stun = 0.9; e.brain = null; this.drop( e ); this.stop = 0.07; } } else { e.hp -= d; if ( ! e.T.heavy && ! o.dot && k > 0 ) { e.stun = Math.max( e.stun, 0.26 ); e.brain = null; this.drop( e ); } }
		if ( ! o.dot && o.kx !== undefined && ! e.T.boss ) { const l = Math.hypot( o.kx, o.kz ) || 1, h = e.T.heavy || e.arm > 0 ? 0.25 : 1; e.kx = o.kx / l * k * h; e.kz = o.kz / l * k * h; }
		if ( e.hp <= 0 ) this.kill( e );

	}
	drop( e ) { for ( const l of e.tele ) this.fx.cancel( l ); e.tele.length = 0; this.tok.delete( e ); }
	heal( n ) { const p = this.pl, h = Math.min( p.max - p.hp, Math.round( n ) ); if ( h <= 0 ) return; p.hp += h; const [ sx, sy ] = this.scr( p.x, 2.2, p.z ); this.ui.num( sx, sy, '+' + h, 'heal' ); this.fx.burst( p.x, 0.6, p.z, 10, 0x70ffb0, 3, 0.35, 0.6, 3, 0 ); }
	kill( e ) {

		if ( e.dying ) return; e.dying = 0.001; e.brain = null; this.drop( e ); this.run.kills ++; this.fx.burst( e.x, e.T.h * 0.5, e.z, 24, e.T.col, 8, 0.5, 0.7 ); this.snd.play( 'die' ); this.stop = 0.045; if ( this.P( 'leech' ) ) this.heal( 1.6 * this.P( 'leech' ) );
		const g = ( e.T.gold || 0 ) * ( e.elite ? 2 : 1 ); if ( g ) { this.run.gold += g; this.run.soul += e.elite ? 3 : 1; }
		if ( e.T.boss ) { this.bossDown( e ); return; }
		if ( this.boss ) return; if ( ! this.es.some( q => ! q.dying ) ) { if ( this.waves && this.waves.length ) this.wave(); else this.cleared(); }

	}
	cleared() { this.slow = 0.35; setTimeout( () => { this.slow = 1; }, 380 ); this.shots.length = 0; this.heal( ( this.save.meta.heal || 0 ) * 2 + this.diff.heal ); this.snd.play( 'door', 0.6 ); this.reward( this.rew ); }
	async bossDown( e ) {

		for ( const q of this.es ) if ( q !== e && ! q.dying ) this.kill( q ); this.shots.length = 0; this.rains.length = 0; this.slow = 0.18; this.flash( 0xffffff ); this.eng.shake = 0.9; this.ui.show( 'boss', false ); this.focus = e; this.zoomT = 0.7; this.pl.inv = 9; this.snd.play( 'gong' ); this.snd.music( null ); const k = e.type; await new Promise( r => setTimeout( r, 1500 ) ); this.slow = 1; this.focus = null; this.zoomT = 1; this.pl.inv = 0.5; this.run.soul += { ox: 20, imugi: 35, yeomra: 60 }[ k ];
		if ( k === 'yeomra' ) { await this.say( TALK.win[ 0 ] ); this.busy = true; this.save.wins ++; this.save.soul += this.run.soul; this.store(); this.onEnd( true, this.run ); return; }
		this.boss = null; this.ui.banner( '수문장 격파', `넋 +${ { ox: 20, imugi: 35 }[ k ] }` ); this.heal( this.pl.max * 0.35 ); this.reward( pick( GK ), 0.3 );

	}
	roll() { const r = Math.random(); return r < 0.58 ? pick( GK ) : r < 0.7 ? 'heal' : r < 0.82 ? 'hammer' : r < 0.92 ? 'gold' : 'soul'; }
	reward( r, luck = 0 ) {

		const I = rewInfo( r ), done = () => this.nextDoors(); this.fx.wave( 0, 1.5, 3, I[ 3 ], 0.6 );
		const run = { heal: () => { this.pl.max += 25; this.heal( 45 ); this.ui.toast( '최대 체력 +25' ); }, gold: () => { this.run.gold += 60; this.ui.toast( '엽전 +60' ); this.snd.play( 'coin' ); }, soul: () => { this.run.soul += 12; this.ui.toast( '넋 +12' ); }, hammer: () => this.hammer() }[ r ] || ( () => this.boon( r, luck ) );
		this.items.push( { x: 0, z: 1.5, r: 1.7, y: 1.7, color: I[ 3 ], html: I[ 1 ], act: '받기', run: async () => { this.snd.play( 'pick' ); await run(); done(); } } );

	}
	async boon( god, luck = 0 ) { this.busy = true; const g = GODS[ god ], o = rollBoons( god, this.run, luck + ( this.save.meta.luck || 0 ) * 0.08 ), i = await this.ui.pickCard( `${ g.name } <small>${ g.title }</small>`, `“${ g.say }”`, o.map( b => this.ui.boonCard( b ) ), { god } ); this.take( o[ i ] ); this.inp.flush(); this.busy = false; }
	take( b ) { const R = this.run; if ( b.slot ) R.slot[ b.slot ] = b; else { R.pass[ b.pas ] = ( R.pass[ b.pas ] || 0 ) + b.m; R.pass[ b.pas + '#' ] = ( R.pass[ b.pas + '#' ] || 0 ) + 1; if ( b.pas === 'hp' ) { this.pl.max += Math.round( 25 * b.m ); this.pl.hp += Math.round( 25 * b.m ); } } this.pl.dashN = this.maxDash(); this.pl.ammo = this.maxAmmo(); this.fx.burst( this.pl.x, 1, this.pl.z, 30, GODS[ b.god ].hex, 7 ); this.snd.play( 'pick' ); this.hudBoons(); }
	async hammer() { this.busy = true; const o = HAMMERS.filter( h => ! this.run.ham[ h.id ] ).sort( () => Math.random() - 0.5 ).slice( 0, 3 ); if ( o.length ) { const i = await this.ui.pickCard( '저승 대장간', '꺼지지 않는 화로가 무기를 다시 벼린다', o.map( h => ( { name: h.n, desc: h.d, tag: '무기 강화', glyph: '鐵', color: '#d0d8e8' } ) ) ); this.run.ham[ o[ i ].id ] = 1; } this.hudBoons(); this.inp.flush(); this.busy = false; }
	hudBoons() { const R = this.run; document.getElementById( 'boons' ).innerHTML = [ 'attack', 'special', 'dash', 'cast' ].map( s => { const b = R.slot[ s ]; return `<span style="--c:${ b ? GODS[ b.god ].color : '#4a4660' }">${ b ? GODS[ b.god ].glyph : '·' }<small>${ { attack: '공격', special: '특수', dash: '질주', cast: '부적' }[ s ] }</small></span>`; } ).join( '' ); }
	shop() {

		this.ui.toast( '저승 장터 — 엽전으로 물건을 살 수 있다' ); const god = pick( GK ), S = [ [ 'heal', 40, '복숭아 · 체력 40%', () => this.heal( this.pl.max * 0.4 ) ], [ god, 90, GODS[ god ].name + '의 축복', () => this.boon( god, 0.1 ) ], [ 'hammer', 110, '무기 강화', () => this.hammer() ] ];
		S.forEach( ( [ k, c, n, f ], i ) => { const it = { x: - 3.4 + i * 3.4, z: - 0.5, r: 1.4, y: 1.7, color: rewInfo( k )[ 3 ], html: `${ n }<small>엽전 ${ c }</small>`, act: '사기', stay: true, run: async () => { if ( this.run.gold < c ) { this.ui.toast( '엽전이 모자라다' ); return; } this.run.gold -= c; this.snd.play( 'coin' ); this.items.splice( this.items.indexOf( it ), 1 ); await f(); } }; this.items.push( it ); } ); this.nextDoors();

	}
	nextDoors() { const R = this.run, nx = PLAN[ R.bi ][ R.ri + 1 ] ?? PLAN[ R.bi + 1 ]?.[ 0 ], n = this.w.room.doors.length; if ( nx === 'shop' ) this.doors( Array( n ).fill( 'shop' ) ); else if ( nx !== 'c' ) this.doors( Array( n ).fill( 'boss' ) ); else { const a = R.n < 2 ? pick( GK ) : this.roll(); let b = this.roll(); for ( let i = 0; i < 9 && b === a; i ++ ) b = this.roll(); this.doors( [ a, b ].slice( 0, n ) ); } }
	doors( rs ) { this.w.room.doors.forEach( ( d, i ) => { const I = rewInfo( rs[ i ] ); d.open = true; d.portal.userData.c.set( I[ 3 ] ); d.rew = rs[ i ]; this.items.push( { x: d.x, z: d.z, r: 1.9, y: 4.6, door: d, html: `<b style="color:${ I[ 2 ] }">${ I[ 0 ] }</b>${ I[ 1 ] }`, act: '들어가기', stay: true, run: () => this.enter( this.mode === 'hub' ? pick( GK ) : rs[ i ] ) } ); } ); }

	/* ---------- player ---------- */
	nearest( max = 99 ) { let b = null, m = max; for ( const e of this.es ) { if ( e.dying || e.born > 0 || e.hide ) continue; const d = Math.hypot( e.x - this.pl.x, e.z - this.pl.z ); if ( d < m ) { m = d; b = e; } } return b; }
	aimYaw() { const p = this.pl, i = this.inp; if ( i.mode === 'mouse' && ! i.sx ) { V.set( i.mx, i.my, 0.5 ).unproject( this.eng.camera ).sub( this.eng.camera.position ); const k = ( 0.9 - this.eng.camera.position.y ) / V.y; return Math.atan2( this.eng.camera.position.x + V.x * k - p.x, this.eng.camera.position.z + V.z * k - p.z ); } if ( i.ax || i.ay ) return Math.atan2( i.ax, i.ay ); const e = this.nearest( p.W === WEAPONS.bow ? 16 : 7 ); return e ? Math.atan2( e.x - p.x, e.z - p.z ) : i.x || i.y ? Math.atan2( i.x, i.y ) : p.yaw; }
	cone( x, z, yaw, reach, half, dmg, o ) { let n = 0; for ( const e of this.es ) { if ( e.dying ) continue; let ok = false; const test = ( ex, ez, r ) => { const dx = ex - x, dz = ez - z, d = Math.hypot( dx, dz ); return d < reach + r && ( d < 1.1 || Math.abs( angDiff( yaw, Math.atan2( dx, dz ) ) ) < half + r / Math.max( 1, d ) ); }; ok = test( e.x, e.z, e.r ); let m = 1; if ( ! ok && e.seg ) for ( let i = 2; i < 20; i += 2 ) if ( test( e.seg[ i ].x, e.seg[ i ].z, 0.55 ) ) { ok = true; m = 0.6; break; } if ( ok ) { n ++; this.hurt( e, dmg * m, { ...o, kx: e.x - x, kz: e.z - z } ); } } if ( n ) this.stop = Math.max( this.stop, o.stop || 0.028 ); return n; }

	player( dt ) {

		const p = this.pl, i = this.inp, R = this.run, H = R.ham; p.inv -= dt; p.hurtT = damp( p.hurtT, 0, 5, dt ); p.comboT -= dt; if ( p.comboT < 0 ) p.combo = 0;
		if ( p.dashN < this.maxDash() ) { p.dashCd -= dt; if ( p.dashCd <= 0 ) { p.dashN ++; p.dashCd = 0.55; } }
		if ( p.ammo < this.maxAmmo() ) { p.ammoT = ( p.ammoT || 0 ) + dt; if ( p.ammoT > 2.6 ) { p.ammoT = 0; p.ammo ++; } }
		const free = ! this.busy && ! p.dead, sp = 6.6 * ( 1 + this.P( 'speed' ) * 0.09 ); let mx = 0, mz = 0; const old = p.yaw;
		if ( free ) {

			if ( ( p.st !== 'dash' ) && i.q.dash > 0 && p.dashN > 0 ) { i.take( 'dash' ); p.dashN --; p.dashCd = 0.55; p.st = 'dash'; p.tm = 0; p.T = 0.19; const a = i.x || i.y ? Math.atan2( i.x, i.y ) : p.yaw; p.da = p.yaw = a; p.inv = Math.max( p.inv, 0.26 ); p.act = 'dash'; this.snd.play( 'dash' ); }
			if ( ! p.st ) {

				if ( i.take( 'ult' ) && p.gauge >= 100 && this.mode === 'run' ) { p.gauge = 0; p.st = 'ult'; p.tm = 0; p.T = 0.75; p.inv = 1.4; p.act = 'raise'; this.flash( 0xfff0c0 ); this.snd.play( 'gong' ); this.fx.wave( p.x, p.z, 11, 0xffd060, 0.8 ); this.fx.wave( p.x, p.z, 7, 0xff4060, 0.6 ); this.shots.length = 0; this.eng.shake = 0.6; for ( const e of this.es.slice() ) if ( Math.hypot( e.x - p.x, e.z - p.z ) < 11 ) { this.fx.bolt( e.x, 8, e.z, e.x, 1, e.z, 0xffe080, 0.6 ); this.hurt( e, 130, { kx: e.x - p.x, kz: e.z - p.z, k: 12 } ); if ( ! e.T.boss ) e.stun = 1.2; } }
				else if ( i.take( 'cast' ) ) { if ( p.ammo > 0 ) { p.ammo --; p.yaw = this.aimYaw(); p.st = 'cast'; p.tm = 0; p.T = 0.24; p.act = 'cast'; const b = R.slot.cast; this.shot( p.x + Math.sin( p.yaw ) * 0.8, p.z + Math.cos( p.yaw ) * 0.8, p.yaw, 17, 42, b ? GODS[ b.god ].hex : 0xffd060, 0.6, { mine: true, slot: 'cast', home: true, life: 1.6 } ); this.snd.play( 'cast' ); } else this.ui.toast( '부적이 없다' ); }
				else if ( i.want( 'special' ) ) { i.q.special = 0; p.yaw = this.aimYaw(); p.st = 'special'; p.tm = 0; p.T = p.W.sp.T; p.fired = 0; p.act = { twin: 'spin', glaive: 'slam', bow: 'shoot' }[ this.save.weapon ]; }
				else if ( i.want( 'attack' ) ) { i.q.attack = 0; const A = p.W.atk[ p.combo ]; p.yaw = this.aimYaw(); p.st = 'attack'; p.tm = 0; p.T = A[ 1 ] * ( H.haste ? 0.82 : 1 ); p.fired = 0; p.cur = A; p.ci = p.combo; p.combo = ( p.combo + 1 ) % 3; p.comboT = p.T + 0.55; p.act = A[ 3 ]; }

			}
			mx = i.x; mz = i.y;

		}
		if ( p.st ) {

			p.tm += dt; const k = p.t = clamp( p.tm / p.T, 0, 1 ); let slow = p.st === 'attack' ? ( this.save.weapon === 'bow' ? 0.45 : 0.15 ) : 0;
			if ( p.st === 'dash' ) { p.vx = Math.sin( p.da ) * 25; p.vz = Math.cos( p.da ) * 25; slow = null; const b = R.slot.dash, c = b ? GODS[ b.god ].hex : p.W.color; this.fx.spark( p.x, 0.5, p.z, c, 0.9, 0.28 ); this.fx.spark( p.x, 1.3, p.z, c, 0.8, 0.28 ); }
			else if ( p.st === 'attack' && ! p.fired && k > 0.26 ) {

				p.fired = 1; const A = p.cur, b = R.slot.attack, c = b ? GODS[ b.god ].hex : p.W.color; let d = A[ 0 ] * ( H.heavy ? 1.3 : 1 ) * ( p.ci === 2 && H.third ? 1.8 : 1 );
				if ( this.save.weapon === 'bow' ) { this.shot( p.x + Math.sin( p.yaw ) * 0.7, p.z + Math.cos( p.yaw ) * 0.7, p.yaw, 26 * ( H.reach ? 1.25 : 1 ), d, c, p.ci === 2 ? 0.6 : 0.4, { mine: true, slot: 'attack', arrow: true, pierce: p.ci === 2, life: 0.75 } ); this.snd.play( 'shoot' ); }
				else { const r = A[ 2 ] * ( H.reach ? 1.25 : 1 ), spin = A[ 3 ] === 'spin'; this.fx.slash( p.x, 1, p.z, p.yaw, r * 1.08, c, 0.2, A[ 4 ], A[ 4 ] * 0.12 ); if ( spin ) this.fx.slash( p.x, 1.05, p.z, p.yaw + Math.PI, r * 1.05, c, 0.24 ); if ( A[ 3 ] === 'slam' ) this.boom( p.x + Math.sin( p.yaw ) * 2, p.z + Math.cos( p.yaw ) * 2, 2, c, 0.15 ); this.cone( p.x, p.z, p.yaw, r, spin ? 3.2 : 1.25, d, { slot: 'attack', k: p.ci === 2 ? 9 : 4, stop: p.ci === 2 ? 0.055 : 0.03 } ); this.snd.play( p.ci === 2 ? 'heavy' : 'swing' ); }

			} else if ( p.st === 'special' ) {

				const b = R.slot.special, c = b ? GODS[ b.god ].hex : p.W.color, d = p.W.sp.dmg * ( H.spx ? 1.55 : 1 ), o = { slot: 'special', k: 7 };
				if ( this.save.weapon === 'twin' ) { slow = 0.55; if ( p.fired < 2 && k > 0.15 + p.fired * 0.42 ) { p.fired ++; const r = 3.3 * ( H.reach ? 1.25 : 1 ); for ( let q = 0; q < 3; q ++ ) this.fx.slash( p.x, 0.8 + q * 0.25, p.z, p.yaw + q * 2.1, r, c, 0.26 ); this.cone( p.x, p.z, 0, r, 4, d * 0.6, o ); this.snd.play( 'heavy' ); } }
				else if ( ! p.fired && k > 0.34 ) { p.fired = 1; if ( this.save.weapon === 'glaive' ) { this.boom( p.x + Math.sin( p.yaw ) * 2, p.z + Math.cos( p.yaw ) * 2, 2, c, 0.3 ); this.shot( p.x + Math.sin( p.yaw ), p.z + Math.cos( p.yaw ), p.yaw, 15, d, c, 1.7, { mine: true, slot: 'special', pierce: true, life: 0.75, ground: true } ); } else { for ( let q = - 2; q <= 2; q ++ ) this.shot( p.x, p.z, p.yaw + q * 0.16, 22, d, c, 0.42, { mine: true, slot: 'special', arrow: true, life: 0.6 } ); this.snd.play( 'shoot' ); } }

			}
			if ( slow !== null ) { const l = p.st === 'attack' && p.ci !== undefined && this.save.weapon !== 'bow' && k < 0.35 ? 5.5 : 0; p.vx = mx * sp * slow + Math.sin( p.yaw ) * l; p.vz = mz * sp * slow + Math.cos( p.yaw ) * l; }
			if ( p.tm >= p.T ) { if ( p.st === 'dash' && R.slot.dash ) { const b = R.slot.dash; this.boom( p.x, p.z, 2.4, GODS[ b.god ].hex, 0.12 ); this.cone( p.x, p.z, 0, 2.4, 4, 16 * b.m, { slot: 'dash', k: 6 } ); } p.st = null; if ( ! p.dead ) p.act = null; }

		} else { p.vx = damp( p.vx, mx * sp, 18, dt ); p.vz = damp( p.vz, mz * sp, 18, dt ); if ( mx || mz ) p.yaw += angDiff( p.yaw, Math.atan2( mx, mz ) ) * ( 1 - Math.exp( - 16 * dt ) ); }
		p.x += ( p.vx + p.kx ) * dt; p.z += ( p.vz + p.kz ) * dt; p.kx = damp( p.kx, 0, 9, dt ); p.kz = damp( p.kz, 0, 9, dt ); this.w.collide( p, p.r );
		const v = Math.hypot( p.vx, p.vz ), g = p.rig.group; g.position.set( p.x, 0, p.z ); g.rotation.y = p.yaw + ( p.act === 'spin' ? p.t * 6.283 * ( p.st === 'special' ? 2 : 1 ) : 0 );
		animate( p.rig, { run: p.st && p.st !== 'dash' ? 0 : clamp( v / 5, 0, 1 ), speed: v, act: p.act, t: p.t, turn: clamp( angDiff( old, p.yaw ) / dt * 0.1, - 1, 1 ) }, dt, this.time ); p.rig.u.flash = p.hurtT > 0.3 ? p.hurtT * 0.8 : p.inv > 0 && ! p.st && this.time * 14 % 2 < 1 ? 0.22 : 0; if ( p.gauge >= 100 && Math.random() < 0.3 ) this.fx.spark( p.x + rnd( - 0.5, 0.5 ), rnd( 0.3, 2 ), p.z + rnd( - 0.5, 0.5 ), 0xffd060, 0.3, 0.4 );
		// interactables
		let near = null; if ( free ) for ( const t of this.items ) if ( Math.hypot( t.x - p.x, t.z - p.z ) < t.r ) near = t; this.near = near; if ( near && i.take( 'use' ) ) { if ( ! near.stay && ! this.npcItem( near ) ) this.items.splice( this.items.indexOf( near ), 1 ); this.snd.play( 'ui' ); near.run(); }

	}
	npcItem( t ) { return t.html === '강림차사'; }

	/* ---------- enemies ---------- */
	animE( e, dt ) { const g = e.rig.group; if ( e.type === 'imugi' ) serpent( e, dt, this.time ); else { g.position.set( e.x, 0, e.z ); g.rotation.y = e.yaw; animate( e.rig, { run: clamp( e.moving / 3, 0, 1 ), speed: e.moving, act: e.stun > 0 && ! e.T.heavy ? 'hurt' : e.act, t: e.t }, dt, this.time ); } const u = e.rig.u; u.flash = e.flash; e.flash = damp( e.flash, 0, 16, dt ); u.tint.set( e.burnT > 0 ? 0xff5010 : e.chillT > 0 ? 0x60c8ff : 0xffb020 ); u.tintA = e.burnT > 0 || e.chillT > 0 ? 0.28 : e.arm > 0 ? 0.16 + Math.sin( this.time * 5 ) * 0.06 : 0; }
	enemies( dt ) {

		const L = this.es; for ( let i = L.length - 1; i >= 0; i -- ) {

			const e = L[ i ];
			if ( e.dying ) { e.dying += dt; e.rig.u.dissolve = clamp( e.dying / ( e.T.boss ? 1.8 : 0.55 ), 0, 1.01 ); if ( e.rig.u.dissolve >= 1 ) { this.release( e ); L.splice( i, 1 ); } else this.animE( e, dt * 0.4 ); continue; }
			if ( e.born > 0 ) { e.born -= dt; if ( e.born <= 0 ) { e.rig.group.visible = true; this.fx.burst( e.x, 1, e.z, 14, 0x9a60ff, 5 ); } continue; }
			e.moving = 0; e.rig.group.visible = ! e.hide;
			if ( ! this.busy && ! e.wait ) {

				if ( e.chillT > 0 ) e.chillT -= dt; else e.chill = 0; if ( e.burnT > 0 ) { e.burnT -= dt; e.bt = ( e.bt || 0 ) + dt; if ( e.bt > 0.5 ) { e.bt = 0; this.hurt( e, e.burn * 0.5, { dot: 1 } ); if ( e.dying ) continue; } } else e.burn = 0;
				e.dt = dt * this.ease( 'sp' ) * ( e.chillT > 0 ? 1 - ( e.chillP || 0.3 ) * ( e.T.boss ? 0.45 : 1 ) : 1 );
				if ( e.stun > 0 ) { e.stun -= dt; e.act = null; } else { e.brain ??= BRAIN[ e.type ]( e, this ); const ox = e.x, oz = e.z; e.brain.next(); if ( e.dying ) continue; if ( e.type !== 'imugi' ) e.moving = Math.min( e.moving, Math.hypot( e.x - ox, e.z - oz ) / Math.max( dt, 0.001 ) ); }
				e.x += e.kx * dt; e.z += e.kz * dt; const kv = Math.hypot( e.kx, e.kz ); e.kx = damp( e.kx, 0, 7, dt ); e.kz = damp( e.kz, 0, 7, dt );
				for ( const q of L ) if ( q !== e && ! q.dying && q.born <= 0 && ! e.T.boss ) { const dx = e.x - q.x, dz = e.z - q.z, r = e.r + q.r + 0.15, d = dx * dx + dz * dz; if ( d < r * r && d > 1e-4 ) { const l = Math.sqrt( d ), f = ( r - l ) / l * 0.4; e.x += dx * f; e.z += dz * f; } }
				const hit = this.w.collide( e, e.r, e.type !== 'imugi' ); if ( hit ) { e.wall = true; if ( e.slam && kv > 6 ) { const s = e.slam; e.slam = 0; this.fx.wave( e.x, e.z, 1.6, 0x4ab8ff ); this.hurt( e, s, { k: 0 } ); if ( e.dying ) continue; } } else e.wall = false; if ( kv < 3 ) e.slam = 0;
				if ( e.type === 'imugi' && e.seg ) { if ( Math.hypot( this.pl.x - e.x, this.pl.z - e.z ) < 1.5 && e.lift < 1.7 ) this.hitPl( 18, e.x, e.z ); for ( let k = 3; k < 18; k += 3 ) if ( Math.hypot( this.pl.x - e.seg[ k ].x, this.pl.z - e.seg[ k ].z ) < 0.8 ) this.hitPl( 9, e.seg[ k ].x, e.seg[ k ].z ); }

			}
			this.animE( e, e.dt || dt ); e.dt ||= 0; if ( e.tele.length > 40 ) e.tele.splice( 0, 20 );
			if ( ! e.hide ) this.fx.blob.push( e.x, 0.03, e.z, e.r * 3.4, 0, 0, 0, 0.55 ); if ( ! e.T.boss ) { const y = e.T.h * e.rig.group.scale.x + 0.35; if ( e.hp < e.max || e.arm > 0 ) this.fx.bar.push( e.x, y, e.z, 1.35, 1, 0.12, 0.14, e.hp / e.max ); if ( e.arm > 0 ) this.fx.bar.push( e.x, y + 0.17, e.z, 1.35, 1, 0.7, 0.1, e.arm / e.armMax ); }

		}

	}
	missiles( dt ) {

		const S = this.shots, p = this.pl, R = this.w.room; for ( let i = S.length - 1; i >= 0; i -- ) {

			const s = S[ i ]; if ( ! s ) continue; s.life -= dt; if ( s.home ) { let b = null, m = 7; for ( const e of this.es ) { if ( e.dying || e.born > 0 || e.hide ) continue; const d = Math.hypot( e.x - s.x, e.z - s.z ); if ( d < m ) { m = d; b = e; } } if ( b ) { const v = Math.hypot( s.vx, s.vz ), a = Math.atan2( s.vx, s.vz ), n = a + clamp( angDiff( a, Math.atan2( b.x - s.x, b.z - s.z ) ), - 7 * dt, 7 * dt ); s.vx = Math.sin( n ) * v; s.vz = Math.cos( n ) * v; } }
			s.x += s.vx * dt; s.z += s.vz * dt; let dead = s.life <= 0 || Math.abs( s.x ) > R.hx + 0.6 || Math.abs( s.z ) > R.hz + 0.6; if ( ! dead && ! s.ground ) for ( const c of R.cols ) if ( Math.hypot( s.x - c[ 0 ], s.z - c[ 1 ] ) < c[ 2 ] ) dead = true;
			if ( ! dead ) { if ( s.mine ) { for ( const e of this.es ) { if ( e.dying || e.born > 0 || e.hide || s.hit?.has( e ) ) continue; let ok = Math.hypot( e.x - s.x, e.z - s.z ) < e.r + s.size * 0.7 + 0.15; if ( ! ok && e.seg ) for ( let k = 2; k < 20; k += 2 ) if ( Math.hypot( e.seg[ k ].x - s.x, e.seg[ k ].z - s.z ) < 0.85 ) { ok = true; break; } if ( ok ) { this.hurt( e, s.dmg, { slot: s.slot, kx: s.vx, kz: s.vz, k: 4 } ); if ( s.pierce ) ( s.hit ??= new Set() ).add( e ); else { dead = true; break; } } } } else if ( Math.hypot( p.x - s.x, p.z - s.z ) < 0.38 + s.size * 0.45 && p.inv <= 0 ) dead = this.hitPl( s.dmg, s.x, s.z ); }
			const y = s.ground ? 0.5 : 1, c = s.c; if ( dead ) { this.fx.burst( s.x, y, s.z, 6, s.col, 4, 0.3, 0.25 ); S.splice( i, 1 ); continue; }
			this.fx.glow.push( s.x, y, s.z, s.size * 2.5, c[ 0 ], c[ 1 ], c[ 2 ], 1 ); if ( s.arrow ) for ( let k = 1; k < 6; k ++ ) this.fx.glow.push( s.x - s.vx * k * 0.011, y, s.z - s.vz * k * 0.011, s.size * ( 1.7 - k * 0.24 ), c[ 0 ], c[ 1 ], c[ 2 ], 0.8 - k * 0.12 ); if ( s.ground ) for ( let k = 0; k < 2; k ++ ) this.fx.spawn( s.x + rnd( - 0.8, 0.8 ), 0.2, s.z + rnd( - 0.8, 0.8 ), 0, rnd( 3, 8 ), 0, 0.35, 1, c[ 0 ], c[ 1 ], c[ 2 ], 3 ); this.fx.blob.push( s.x, 0.035, s.z, s.size * 2, c[ 0 ] * 0.4, c[ 1 ] * 0.4, c[ 2 ] * 0.4, 0.35 );

		}
		for ( let i = this.rains.length - 1; i >= 0; i -- ) { const r = this.rains[ i ]; r.t -= dt; const k = r.t / r.T, c = rgb( r.col ); if ( ! r.bolt && k < 0.5 ) this.fx.glow.push( r.x, k * 22, r.z, 2.2, c[ 0 ], c[ 1 ], c[ 2 ], 1 ); if ( r.t <= 0 ) { if ( r.bolt ) this.fx.bolt( r.x + 1, 11, r.z, r.x, 0.2, r.z, r.col, 0.8 ); this.boom( r.x, r.z, r.r, r.col, 0.12 ); this.area( r.x, r.z, r.r, r.dmg ); this.rains.splice( i, 1 ); } }

	}

	snapCam() { this.cam.set( this.pl.x * 0.7, 0, this.pl.z * 0.7 - 0.5 ); this.zoom = this.zoomT; this.camera( 0 ); }
	camera( dt ) { G.ink.value = this.mode === 'title' ? 0.4 : 1; if ( this.mode === 'title' ) { const c = this.eng.camera, w = innerWidth > innerHeight, t = this.time * 0.25, x = w ? - 1.0 : 0; c.position.set( x + Math.sin( t ) * 0.35, 1.35 + Math.sin( t * 0.7 ) * 0.08, w ? 4.4 : 5.6 ); c.lookAt( x, w ? 1.2 : 0.55, 0 ); this.eng.sun.position.set( 5, 9, 7 ); this.eng.sun.target.position.set( 0, 0, 0 ); return; } const f = this.focus, p = this.pl, i = this.inp, m = i.mode === 'mouse' && ! this.busy, tx = f ? f.x : p.x * 0.82 + ( m ? i.mx * 1.5 : 0 ), tz = f ? f.z + 1 : p.z * 0.8 - 0.8 - ( m ? i.my * 1.1 : 0 ); this.cam.x = damp( this.cam.x, tx, 5.5, dt ); this.cam.z = damp( this.cam.z, tz, 5.5, dt ); this.zoom = damp( this.zoom, this.zoomT, 3, dt ); const c = this.eng.camera, z = this.zoom * ( innerWidth > innerHeight ? 0.86 : 1 ); c.position.set( this.cam.x, 16.4 * z, this.cam.z + 14.2 * z ); c.lookAt( this.cam.x, 0.7, this.cam.z ); const s = this.eng.sun; s.position.set( this.cam.x - 9, 20, this.cam.z + 7 ); s.target.position.set( this.cam.x, 0, this.cam.z - 1 ); }

	update( real ) {

		if ( ! this.pl.rig || ! this.w.room ) return; let dt = Math.min( real, 1 / 20 ); if ( this.stop > 0 ) { this.stop -= dt; dt *= 0.06; } dt *= this.slow; this.dt = dt; this.time += dt; G.time.value += dt; const p = this.pl;
		if ( this.mode === 'run' && ! this.busy ) this.run.t += real;
		this.player( dt ); this.enemies( dt ); this.missiles( dt ); this.fx.update( dt );
		// boiling hell: random geysers during fights
		if ( this.mode === 'run' && this.run.bi === 1 && ! this.busy && ! this.boss && this.es.length ) { this.gey = ( this.gey || 3 ) - dt; if ( this.gey < 0 ) { this.gey = rnd( 1.6, 3.2 ); this.rain( p.x + rnd( - 4, 4 ), p.z + rnd( - 4, 4 ), 1.6, 1.15, 10, 0xff7a20 ); } }
		G.player.value.set( p.x, 0, p.z ); this.fx.blob.push( p.x, 0.03, p.z, 1.6, 0, 0, 0, 0.55 ); const c = this.near || p.gauge < 100 ? 0.45 : 0.9; this.fx.ring.push( p.x, 0.04, p.z, 1.9, 0.25 * c, 0.9 * c, 1 * c, 1 );
		for ( const l of this.w.room.lamps ) { const C = rgb( this.w.room.B.glow ); this.fx.ring.push( l[ 0 ], 0.05, l[ 1 ], 7.5 + Math.sin( this.time * 3 + l[ 0 ] ) * 0.2, C[ 0 ] * 0.4, C[ 1 ] * 0.4, C[ 2 ] * 0.4, 0 ); }
		for ( const d of this.w.room.doors ) d.portal.userData.on = damp( d.portal.userData.on, d.open ? 1 : 0, 3, real );
		if ( this.npc ) animate( this.rigs.gangrim, { run: 0, speed: 0, act: null, t: 0 }, dt, this.time );
		// item orbs and labels
		let li = 0; for ( const t of this.items ) { if ( t.color ) { const C = rgb( t.color ), y = 1.1 + Math.sin( this.time * 2 + t.x ) * 0.12; this.fx.glow.push( t.x, y, t.z, 1.5, C[ 0 ], C[ 1 ], C[ 2 ], 1 ); this.fx.ring.push( t.x, 0.06, t.z, 2.3, C[ 0 ], C[ 1 ], C[ 2 ], 0.8 ); if ( Math.random() < 0.25 ) this.fx.spawn( t.x + rnd( - 0.6, 0.6 ), 0.1, t.z + rnd( - 0.6, 0.6 ), 0, 1.6, 0, 0.8, 0.22, C[ 0 ], C[ 1 ], C[ 2 ], 1 ); } if ( li < 5 && ! this.busy && ( ! t.w || this.near === t ) ) { const [ sx, sy ] = this.scr( t.x, t.y, t.z ); this.ui.label( li ++, sx, Math.max( innerHeight > 460 ? 150 : 118, sy ), t.html + ( this.near === t ? `<u>${ this.inp.mode === 'touch' ? '' : '[E] ' }${ t.act }</u>` : '' ) ); } } for ( ; li < 5; li ++ ) this.ui.label( li, 0, 0, null );
		this.camera( real ); this.fx.flush(); this.hud();

	}
	hud() {

		const u = this.ui, p = this.pl, R = this.run, f = Math.max( 0, p.hp / p.max ); u.set( 'hpT', `${ Math.ceil( Math.max( 0, p.hp ) ) } / ${ p.max }` ); u.style( 'hpB', 'transform', `scaleX(${ f.toFixed( 3 ) })` ); u.style( 'gaB', 'transform', `scaleX(${ ( p.gauge / 100 ).toFixed( 2 ) })` ); u.set( 'gold', R.gold + '' ); u.set( 'soul', ( this.mode === 'hub' ? this.save.soul : R.soul ) + '' ); u.set( 'dashes', '◆'.repeat( p.dashN ) + '◇'.repeat( Math.max( 0, this.maxDash() - p.dashN ) ) ); u.set( 'ammo', '符'.repeat( p.ammo ) + '·'.repeat( Math.max( 0, this.maxAmmo() - p.ammo ) ) ); u.set( 'lives', '♥'.repeat( R.lives ) ); if ( this.gready !== p.gauge >= 100 ) { this.gready = p.gauge >= 100; u.show( 'ga', this.gready ); }
		if ( this.boss ) u.style( 'bossB', 'transform', `scaleX(${ Math.max( 0, this.boss.hp / this.boss.max ).toFixed( 3 ) })` ); const nu = !! this.near; if ( nu !== this.nu ) { this.nu = nu; document.getElementById( 'tuse' ).classList.toggle( 'show', nu ); } this.eng.hurt.value = Math.max( p.hurtT * 0.9, f < 0.3 && this.mode === 'run' ? 0.35 + Math.sin( this.time * 4 ) * 0.12 : 0 );

	}

}
