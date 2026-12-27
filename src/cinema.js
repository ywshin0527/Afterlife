// development-only: the story films, rendered frame by frame with the game's own engine (see tools/film.mjs)
import { G, THREE, Builder, sph, cyl, box, lathe, horn, slab, cone, rnd, clamp, damp } from './core.js';
import { makeRig, animate, SEG, SEGL } from './chars.js';
import { World, BIOMES, roof } from './world.js';
import { FX } from './fx.js';
import { serpent } from './enemies.js';
import { I, bus } from './audio.js';

const es = k => k * k * ( 3 - 2 * k ), L = ( a, b, k ) => a + ( b - a ) * k;
export const FILMS = { intro: [ 'river', 'road', 'water', 'king', 'ox', 'imugi', 'eyes', 'fight', 'title' ], ending: [ 'gate', 'dawn', 'guide', 'fin' ] };

export class Cinema {

	constructor( eng ) { this.eng = eng; this.w = new World( eng.scene ); this.fx = new FX( eng.scene ); this.rigs = []; this.objs = []; this.time = 0; this.cap = document.createElement( 'div' ); this.cap.id = 'cap'; document.body.append( this.cap ); this.blk = document.createElement( 'div' ); this.blk.id = 'blk'; document.body.append( this.blk ); }
	rig( n, x, z, yaw, s = 1, y = 0 ) { const r = makeRig( n ); r.group.position.set( x, y, z ); r.group.rotation.y = yaw; r.group.scale.setScalar( s ); this.eng.scene.add( r.group ); this.rigs.push( r ); r.a = { run: 0, speed: 0, act: null, t: 0 }; return r; }
	set( b ) { const m = b.static(); this.eng.scene.add( m ); this.objs.push( m ); return m; }
	cam( x, y, z, lx, ly, lz, fov = 34 ) { const c = this.eng.camera; if ( c.fov !== fov ) { c.fov = fov; c.updateProjectionMatrix(); } c.position.set( x, y, z ); c.lookAt( lx, ly, lz ); }
	sun( x, y, z ) { this.eng.sun.position.set( x, y, z ); }
	begin( id ) { this.s = SHOTS[ id ]; this.t = 0; this.w.clear(); G.ink.value = 0.7; G.player.value.set( 0, 0, 0 ); this.eng.sun.target.position.set( 0, 0, 0 ); this.s.setup( this ); for ( let i = 0; i < 30; i ++ ) for ( const r of this.rigs ) animate( r, r.a, 0.04, i * 0.04 ); this.cap.innerHTML = this.s.cap ? `<p>${ this.s.cap }</p>` : ''; return this.s.T; }
	frame( dt ) {

		const s = this.s, t = this.t; this.time += dt; G.time.value += dt; s.tick( this, t, dt );
		for ( const r of this.rigs ) if ( r.kind !== 'imugi' ) animate( r, r.a, dt, this.time );
		this.fx.update( dt ); this.fx.flush(); this.cap.style.opacity = s.title ? clamp( ( t - 1.6 ) / 1.2, 0, 1 ) : clamp( Math.min( ( t - 0.5 ) / 0.6, ( s.T - 0.3 - t ) / 0.5 ), 0, 1 );
		const f = s.cut ? 0.12 : 0.8, o = s.title ? 0.9 : f; this.blk.style.opacity = 1 - clamp( Math.min( t / f, ( s.T - t ) / o ), 0, 1 ); this.eng.render( dt ); this.t += dt;

	}

}
const moon = ( c, x, y, z, r, col, i = 0.9 ) => { const m = new THREE.MeshBasicNodeMaterial( { color: new THREE.Color( col ).multiplyScalar( i ), fog: false } ), o = new THREE.Mesh( new THREE.SphereGeometry( r, 40, 24 ), m ); o.position.set( x, y, z ); c.eng.scene.add( o ); return o; };
const SHOTS = {
	river: { T: 7, cap: '옛날, 불라국 왕의 일곱째 왕자는<br>태어나자마자 강물에 버려졌다.', setup( c ) {

		c.w.light( c.eng, BIOMES[ 0 ] ); c.eng.sun.intensity = 1.6; const b = new Builder();
		b.add( box( 1.5, 0.5, 0.95 ), 0x3fa890, { p: [ 0, 0.2, 0 ], c2: 0x1a4a50 } ); b.add( box( 1.62, 0.1, 1.07 ), 0xf0bc50, { p: [ 0, 0.47, 0 ] } ); b.add( sph( 0.24 ), 0xf5d8c0, { p: [ 0.36, 0.62, 0 ] } ); b.add( sph( 0.25 ), 0x1a1016, { p: [ 0.42, 0.66, 0 ], s: [ 0.95, 1, 1 ] } ); b.add( sph( 0.42 ), 0xf4eee6, { p: [ - 0.18, 0.5, 0 ], s: [ 1.3, 0.55, 0.85 ] } ); b.add( box( 0.16, 0.06, 0.8 ), 0xd01f38, { p: [ - 0.12, 0.72, 0 ] } );
		for ( let i = 0; i < 14; i ++ ) { const a = i / 14 * 6.283; b.add( cone( 0.26, 0.95, 5 ), 0xff9ac0, { p: [ Math.cos( a ) * 1.15, 0.1, Math.sin( a ) * 0.92 ], r: [ Math.sin( a ) * 0.95, 0, - Math.cos( a ) * 0.95 ], s: [ 1, 1, 1 ], glow: 0.25 } ); }
		c.o = c.set( b ); const q = new Builder(); for ( let i = 0; i < 46; i ++ ) { const x = rnd( - 14, 14 ), z = rnd( - 16, 5 ); if ( Math.hypot( x, z ) < 3 ) continue; q.add( cyl( 0.5, 0.5, 0.04, 9 ), 0x2a6a60, { p: [ x, 0, z ] } ); if ( i % 3 === 0 ) for ( let k = 0; k < 6; k ++ ) q.add( cone( 0.12, 0.42, 5 ), 0xffb8d8, { p: [ x + Math.cos( k ) * 0.12, 0.16, z + Math.sin( k ) * 0.12 ], r: [ Math.sin( k ) * 0.6, 0, - Math.cos( k ) * 0.6 ], glow: 0.7 } ); } const m = c.set( q ); m.position.y = - 7.95; c.sun( - 6, 9, 3 );

	}, tick( c, t, dt ) { const k = es( t / 7 ); c.o.position.set( L( 1.6, - 0.8, t / 7 ), - 7.85 + Math.sin( t * 1.6 ) * 0.08, 0 ); c.o.rotation.set( Math.sin( t * 1.3 ) * 0.05, 0.4 + t * 0.06, Math.sin( t * 1.1 ) * 0.06 ); const p = c.o.position; c.cam( L( - 4, 1.2, k ), - 7.85 + L( 6.5, 2.7, k ), L( 9, 5.2, k ), p.x, p.y + 0.3, 0 ); if ( Math.random() < 0.5 ) c.fx.spawn( p.x + rnd( - 5, 5 ), - 7.6, rnd( - 5, 3 ), 0, 0.5, 0, 2, 0.14, 0.6, 1, 1, 0.3 ); c.fx.ring.push( p.x, - 7.9, 0, 9, 0.35, 0.28, 0.2, 0 ); } },

	road: { T: 8, cap: '세월이 흘러 왕이 죽을병에 걸리자,<br>바리만이 산 몸으로 저승길에 올랐다.', setup( c, who = 'twin' ) {

		c.w.light( c.eng, BIOMES[ 3 ] ); const b = new Builder(), B = BIOMES[ 3 ]; for ( let i = 0; i < 26; i ++ ) { const z = 10 - i * 1.6; b.add( box( 3.4, 0.35, 1.5 ), i % 2 ? 0x565a74 : 0x484c66, { p: [ rnd( - 0.08, 0.08 ), - 0.18, z ], r: [ 0, rnd( - 0.04, 0.04 ), 0 ] } ); if ( i % 4 === 0 ) for ( const e of [ - 1, 1 ] ) { b.add( cyl( 0.11, 0.15, 1.9, 7 ), 0x6a3428, { p: [ e * 1.9, 0.7, z ] } ); b.add( sph( 0.24, 10, 8 ), 0xffb050, { p: [ e * 1.9, 1.75, z ], glow: 1.4 } ); b.add( cone( 0.34, 0.24, 8 ), 0x2a2a3c, { p: [ e * 1.9, 2.05, z ] } ); } b.add( box( 0.5, 7, 0.5 ), 0x383c54, { p: [ 0, - 3.8, z ], c2: 0x10101c } ); }
		for ( const e of [ - 1, 1 ] ) { b.add( cyl( 0.4, 0.45, 8, 10 ), 0xa8202c, { p: [ e * 3, 3.5, - 24 ] } ); } b.add( box( 8, 0.6, 0.7 ), 0xa8202c, { p: [ 0, 6.6, - 24 ] } ); roof( b, B, 0, 7.2, - 24, 10, 4 ); c.set( b ); c.m = moon( c, 0, 9, - 62, 12, 0xff6a50, 0.8 );
		c.h = c.rig( who, 0, 5, Math.PI ); c.gh = []; for ( let i = 0; i < 8; i ++ ) { const e = i % 2 ? 1 : - 1, r = c.rig( 'wraith', e * rnd( 3.6, 5.5 ), 3 - i * 2.6, Math.PI, 1.1, rnd( - 0.6, 0 ) ); r.a.speed = 1; c.gh.push( r ); } c.sun( 5, 7, 6 );

	}, tick( c, t, dt ) { const z = 5 - t * 1.75; c.h.group.position.z = z; Object.assign( c.h.a, { run: 0.55, speed: 2.6 } ); for ( const g of c.gh ) g.group.position.z -= dt * 0.8; c.eng.sun.target.position.z = z; c.sun( 5, 8, z + 7 ); G.player.value.set( 0, 0, z ); const k = es( t / 8 ); c.cam( L( 2.6, 0.4, k ), L( 0.8, 2.1, k ), z + L( 3.4, 6.5, k ), 0, L( 1.3, 2.2, k ), z - 3, 40 ); } },

	water: { T: 7.5, cap: '아홉 해 고행 끝에 손에 넣은 생명수.<br>죽은 이도 되살리는 물이었다.', setup( c ) {

		c.m && ( c.m.visible = false ); c.w.build( c.eng, 0, { hx: 9, hz: 7, cut: 3, doors: 0 } ); const b = new Builder(); b.add( lathe( [ [ 0, 0 ], [ 0.8, 0 ], [ 0.6, 0.18 ], [ 0.24, 0.4 ], [ 0.2, 0.8 ], [ 0.62, 1.05 ], [ 0.72, 1.2 ], [ 0.6, 1.2 ], [ 0, 1.08 ] ], 20 ), 0x8a94b0 ); for ( let i = 0; i < 20; i ++ ) { const a = rnd( 6.283 ), r = rnd( 1.0, 3 ), x = Math.cos( a ) * r, z = Math.sin( a ) * r - 0.4; if ( z > 0.6 && x > - 1.2 && x < 1.2 ) continue; for ( let k = 0; k < 6; k ++ ) b.add( cone( 0.09, 0.3, 5 ), i % 2 ? 0x8ff4ff : 0xff9ac8, { p: [ x + Math.cos( k ) * 0.1, 0.2, z + Math.sin( k ) * 0.1 ], r: [ Math.sin( k ) * 0.7, 0, - Math.cos( k ) * 0.7 ], glow: 0.6 } ); } const s = c.set( b ); s.position.set( 0, 0, 0 );
		c.h = c.rig( 'bare', - 1.0, 0.25, 1.75 ); c.h.a.act = 'offer'; c.sun( 3, 8, 7 ); G.lamp.value.set( 0x80f0ff );

	}, tick( c, t ) { const k = es( t / 7.5 ), y = L( 1.35, 1.62, es( clamp( t / 4, 0, 1 ) ) ), x = L( 0, - 0.42, es( clamp( ( t - 2 ) / 4, 0, 1 ) ) ); c.fx.glow.push( x, y, 0.2, 1.5 + Math.sin( t * 4 ) * 0.1, 0.3, 0.95, 1, 1 ); c.fx.glow.push( x, y, 0.2, 0.5, 1, 1, 1, 1 ); if ( Math.random() < 0.8 ) c.fx.spawn( x + rnd( - 0.5, 0.5 ), y - 0.5, 0.2 + rnd( - 0.5, 0.5 ), 0, 1.1, 0, 1.3, 0.12, 0.4, 1, 1, 0.3 ); c.cam( L( 2.6, 1.1, k ), L( 2.3, 1.75, k ), L( 4.6, 2.7, k ), - 0.4, 1.45, 0 ); } },

	king: { T: 8, cap: '“들어온 자는, 나갈 수 없다.”<small>— 염라대왕</small>', setup( c ) { c.w.build( c.eng, 2, { hx: 13, hz: 10, cut: 4, doors: 0, layout: 3 } ); c.k = c.rig( 'yeomra', 0, - 5.5, 0, 3.6 ); c.h = c.rig( 'twin', 0, 5.4, Math.PI ); c.sun( 5, 9, 9 ); G.lamp.value.set( 0xff9080 ); }, tick( c, t ) { const k = es( t / 8 ); c.k.a.act = t > 3.4 ? 'raise' : null; c.cam( L( 2.2, - 1.3, k ), L( 0.55, 1.2, k ), L( 9.6, 11, k ), 0, L( 2.2, 4.2, k ), - 3, 44 ); if ( t > 3.4 ) for ( let i = 0; i < 2; i ++ ) c.fx.spawn( rnd( - 8, 8 ), 0.1, rnd( - 8, 3 ), 0, rnd( 2, 5 ), 0, 1.4, 0.35, 1, 0.2, 0.15, 0.5 ); if ( t > 3.4 && t < 3.45 ) { c.fx.wave( 0, - 5, 12, 0xff3040, 1.2 ); c.eng.shake = 0.35; } } },

	ox: { T: 2.8, cut: 1, setup( c ) { c.w.build( c.eng, 0, { hx: 12, hz: 9, cut: 4, doors: 0 } ); c.h = c.rig( 'ox', 0, 0, 0, 1.65 ); c.sun( 5, 9, 8 ); }, tick( c, t ) { c.h.a.act = t < 1.15 ? 'wind' : 'strike'; c.h.a.t = 0; if ( t >= 1.2 && ! c.d ) { c.d = 1; c.fx.wave( 0, 3, 6, 0xff7030, 0.6 ); c.fx.burst( 0, 0.3, 3, 90, 0xff8030, 13, 0.6, 0.9, 5 ); c.eng.shake = 0.9; } c.cam( 1.4, 1.1, L( 8.2, 7.2, t / 2.8 ), 0, 2.2, 0, 42 ); } },

	imugi: { T: 2.8, cut: 1, setup( c ) { c.w.build( c.eng, 1, { hx: 12, hz: 9, cut: 4, doors: 0 } ); c.h = c.rig( 'imugi', 0, 0, 0 ); c.e = { x: - 3, z: - 7, yaw: 0, lift: 2.6, jaw: 0, rig: c.h }; c.sun( 5, 9, 8 ); }, tick( c, t, dt ) { const e = c.e, k = t / 2.8; e.yaw = Math.sin( t * 2.6 ) * 0.75; e.x += Math.sin( e.yaw ) * 5 * dt; e.z += Math.cos( e.yaw ) * 5 * dt; e.lift = 2.4 + Math.sin( t * 3 ) * 0.7; e.jaw = t > 1.3 ? 1 : 0; serpent( e, dt, t ); c.cam( e.x + 1.6, 1.9, e.z + L( 6.4, 4.4, k ), e.x, 2.7, e.z, 44 ); if ( t > 1.3 ) c.fx.glow.push( e.x + Math.sin( e.yaw ), e.lift + 0.6, e.z + Math.cos( e.yaw ), 1.4 + k, 0.3, 1, 0.9, 0.7 ); } },

	eyes: { T: 2.6, cut: 1, cap: '“그렇다면—”', setup( c ) { c.w.build( c.eng, 2, { hx: 12, hz: 9, cut: 4, doors: 0 } ); c.h = c.rig( 'twin', 0, 0, 0.28 ); G.ink.value = 0.22; c.sun( 5, 5, 8 ); }, tick( c, t ) { c.cam( 0.05, 1.86, L( 1.7, 1.25, t / 2.6 ), 0.02, 1.83, 0, 30 ); } },

	fight: { T: 6.4, cut: 1, cap: '“베어서라도, 돌아간다.”', setup( c ) {

		c.w.build( c.eng, 2, { hx: 12, hz: 9, cut: 4, doors: 0, layout: 3 } ); c.h = c.rig( 'twin', 0, 5, Math.PI ); c.en = [ [ 'dokkaebi', - 2.2, 1 ], [ 'yacha', 2.2, 0.4 ], [ 'dokkaebi', 0.3, - 1.6 ], [ 'archer', - 4.8, - 3 ], [ 'brute', 3.4, - 3.6 ], [ 'wraith', - 1.6, - 4.6 ], [ 'yacha', 5, 1.2 ] ].map( ( [ n, x, z ] ) => { const r = c.rig( n, x, z, Math.atan2( - x, 5 - z ), n === 'brute' ? 1.18 : 1.05 ); r.a.act = n === 'dokkaebi' ? 'wind' : n === 'archer' ? 'draw' : null; return r; } ); c.sun( 6, 10, 7 ); c.q = 0;
		c.plan = [ [ 0.5, 'dash', - 1.4, 2.0 ], [ 0.75, 'slashA', - 1.4, 1.9, 0 ], [ 1.25, 'dash', 1.4, 1.2 ], [ 1.45, 'slashB', 1.5, 1.2, 1 ], [ 2.0, 'dash', 0.3, 0 ], [ 2.2, 'spin', 0.3, - 0.3, 2 ], [ 3.0, 'dash', 0, - 3 ], [ 3.2, 'spin', 0, - 3.1, 5 ], [ 4.1, 'raise', 0, - 3, 9 ] ];

	}, tick( c, t, dt ) {

		const g = c.h.group, P = c.plan; while ( c.q < P.length && t >= P[ c.q ][ 0 ] ) { const [ , a, x, z, n ] = P[ c.q ++ ]; c.h.a.act = a; c.h.t0 = t; c.to = [ x, z ]; if ( a !== 'raise' && Math.hypot( x - g.position.x, z - g.position.z ) > 0.2 ) g.rotation.y = Math.atan2( x - g.position.x, z - g.position.z ); if ( n !== undefined ) { const kill = r => { r.dead = t; r.u.flash = 0.8; const p = r.group.position; c.fx.burst( p.x, 1, p.z, 40, 0xffb060, 9, 0.5, 0.8 ); }; if ( n < 9 ) { const e = c.en[ n ]; g.rotation.y = Math.atan2( e.group.position.x - x, e.group.position.z - z ); for ( const q of a === 'spin' ? [ 0, 2.1, 4.2 ] : [ 0 ] ) c.fx.slash( x, 1, z, g.rotation.y + q, 3.2, 0x58e6ff, 0.32, a === 'slashB' ? - 1 : 1 ); kill( e ); if ( n === 5 ) kill( c.en[ 3 ] ); } else { c.fx.wave( x, z, 12, 0xffd060, 1 ); c.fx.wave( x, z, 8, 0xff4060, 0.8 ); for ( const e of c.en ) if ( ! e.dead ) { const p = e.group.position; c.fx.bolt( p.x, 9, p.z, p.x, 1, p.z, 0xffe080, 0.8 ); kill( e ); } } c.eng.shake = n > 8 ? 0.8 : 0.22; } }
		if ( c.to ) { g.position.x = damp( g.position.x, c.to[ 0 ], 14, dt ); g.position.z = damp( g.position.z, c.to[ 1 ], 14, dt ); if ( c.h.a.act === 'dash' ) { c.fx.spark( g.position.x, 0.6, g.position.z, 0x58e6ff, 1, 0.35 ); c.fx.spark( g.position.x, 1.3, g.position.z, 0x58e6ff, 0.9, 0.35 ); } c.h.a.t = clamp( ( t - c.h.t0 ) / 0.45, 0, 1 ); if ( c.h.a.act === 'spin' ) g.rotation.y += dt * 14 * ( 1 - c.h.a.t ); }
		for ( const e of c.en ) if ( e.dead ) { e.u.flash = damp( e.u.flash, 0, 8, dt ); e.u.dissolve = clamp( ( t - e.dead ) / 0.8, 0, 1.01 ); e.group.visible = e.u.dissolve < 1; }
		const p = g.position, k = t / 6.4; G.player.value.set( p.x, 0, p.z ); c.fx.blob.push( p.x, 0.03, p.z, 1.6, 0, 0, 0, 0.5 ); c.cx = damp( c.cx ?? p.x, p.x, 4, dt ); c.cz = damp( c.cz ?? p.z - 2, p.z - 1, 4, dt ); c.cam( c.cx + L( 5, - 3, es( k ) ), L( 4.2, 5.4, k ), c.cz + 9, c.cx, 0.9, c.cz, 38 );

	} },

	title: { T: 7, title: 1, cap: '<b>황천역행</b><i>黃泉逆行</i><p>바리, 저승을 거스르다</p>', setup( c ) { c.w.build( c.eng, 3, { hx: 10, hz: 7, cut: 3, doors: 1 } ); c.w.room.doors[ 0 ].portal.userData.on = 1.3; c.w.room.doors[ 0 ].portal.userData.c.set( 0xffc070 ); c.h = c.rig( 'twin', 0, - 1, 0 ); c.sun( 5, 8, 8 ); }, tick( c, t ) { const k = es( clamp( t / 6, 0, 1 ) ); c.cam( 0, L( 0.7, 1.5, k ), L( 2.6, 6.2, k ), 0, L( 1.5, 1.9, k ), - 1, 36 ); if ( Math.random() < 0.7 ) c.fx.spawn( rnd( - 4, 4 ), 0, rnd( - 4, 2 ), 0, 1.4, 0, 2.2, 0.16, 1, 0.65, 0.25, 0.3 ); } },

	gate: { T: 7, cap: '마침내 저승의 문이 열리고,<br>바리는 빛 속으로 걸어 나갔다.', setup( c ) { c.w.build( c.eng, 2, { hx: 10, hz: 8, cut: 3, doors: 1 } ); c.d = c.w.room.doors[ 0 ].portal.userData; c.d.c.set( 0xfff0c8 ); c.h = c.rig( 'bare', 0, 2, Math.PI ); c.sun( 3, 8, 7 ); G.lamp.value.set( 0xffe0a0 ); }, tick( c, t ) { c.d.on = clamp( t * 0.6, 0, 2.2 ); const z = 2 - Math.max( 0, t - 1 ) * 1.75; Object.assign( c.h.a, t > 1 && z > - 7.6 ? { run: 0.5, speed: 2.4 } : { run: 0, speed: 0 } ); c.h.group.position.z = z; const g = Math.max( 0, t - 1 ); c.fx.glow.push( 0, 1.8, - 7.6, 4 + g * 2.6, 1, 0.85, 0.55, 0.9 ); if ( Math.random() < 0.8 ) c.fx.spawn( rnd( - 1, 1 ), rnd( 3 ), - 7.4, rnd( - 1, 1 ), rnd( 1 ), 3, 1.8, 0.2, 1, 0.85, 0.5, 0.4 ); c.cam( L( 1.8, 0, es( t / 7 ) ), L( 1.2, 2.1, t / 7 ), z + L( 4.4, 5.4, t / 7 ), 0, 1.5, z - 2, 38 ); } },

	dawn: { T: 8, cap: '생명수 한 모금에 왕은 눈을 떴고,<br>바리는 물었다. 왜 나를 버렸느냐고.', setup( c ) {

		c.w.light( c.eng, { ...BIOMES[ 3 ], sky: [ 0xd87048, 0xffb878, 0xffe8b8 ], hemi: [ 0xffd8b0, 0x805060, 2 ], sun: 0xffd8a0, rim: 0xffd090, lamp: 0xffc080, fog: 0xffa070 } ); c.eng.scene.background.set( 0xe88858 ); moon( c, 7, 6, - 60, 9, 0xfff0c0, 1.5 ); const b = new Builder(), B = BIOMES[ 2 ]; b.add( box( 14, 0.4, 9 ), 0x8a4a30, { p: [ 0, - 0.2, 0 ] } ); for ( let i = 0; i < 14; i ++ ) b.add( box( 0.96, 0.03, 9 ), i % 2 ? 0x9a5638 : 0x8c4c32, { p: [ i - 6.5, 0.01, 0 ] } );
		for ( const x of [ - 6, - 2, 2, 6 ] ) { b.add( cyl( 0.28, 0.3, 6, 12 ), 0xb0202c, { p: [ x, 3, - 4 ] } ); b.add( box( 1.2, 0.35, 0.6 ), 0x2f9f80, { p: [ x, 5.2, - 4 ] } ); } b.add( box( 14, 0.5, 0.5 ), 0x2f9f80, { p: [ 0, 5.6, - 4 ] } ); b.add( box( 14, 0.7, 0.2 ), 0xb0202c, { p: [ 0, 0.5, - 4 ] } );
		b.add( box( 3.4, 0.55, 1.7 ), 0x5a2028, { p: [ 1.7, 0.28, 0 ] } ); b.add( box( 3.3, 0.2, 1.6 ), 0xf0bc50, { p: [ 1.7, 0.62, 0 ] } ); b.add( sph( 0.7 ), 0xc02838, { p: [ 1.6, 0.72, 0 ], s: [ 2, 0.5, 1 ] } ); b.add( box( 0.5, 0.2, 0.9 ), 0xf4eee6, { p: [ 0.3, 0.78, 0 ] } ); b.add( sph( 0.21 ), 0xe8b898, { p: [ 0.38, 0.98, 0 ] } ); b.add( sph( 0.22 ), 0xd8d8e0, { p: [ 0.28, 1.0, 0 ], s: [ 0.8, 1, 1 ] } ); b.add( cone( 0.12, 0.45, 8 ), 0xe0e0e8, { p: [ 0.66, 0.9, 0 ], r: [ 0, 0, - 1.4 ] } ); c.set( b ); c.h = c.rig( 'bare', - 0.95, 0.15, 1.6 ); c.h.a.act = 'kneel'; c.sun( 6, 7, - 5 );

	}, tick( c, t ) { const k = es( t / 8 ), g = clamp( t / 3, 0, 1 ), f = clamp( ( t - 3.6 ) / 1.6, 0, 1 ); const x = L( - 0.35, 0.4, f ), y = 1.35 - f * 0.25; if ( f < 1 ) { c.fx.glow.push( x, y, 0.1, 0.9 * g, 0.4, 1, 1, 1 ); c.fx.glow.push( x, y, 0.1, 0.3 * g, 1, 1, 1, 1 ); } else { c.fx.glow.push( 1.2, 1, 0.1, 3.4 * clamp( 8 - t, 0, 1 ), 0.5, 1, 0.8, 0.35 ); if ( Math.random() < 0.7 ) c.fx.spawn( rnd( 3 ), 0.9, rnd( - 0.6, 0.6 ), 0, 1, 0, 1.4, 0.14, 0.6, 1, 0.8, 0.3 ); } c.cam( L( - 2.4, 0.8, k ), L( 1.6, 2.2, k ), L( 5.4, 5.0, k ), 0.4, 1.05, 0, 36 ); } },

	guide: { T: 8, cap: '그리고 스스로 저승길로 돌아가,<br>길 잃은 넋들을 이끄는 신이 되었다.', setup( c ) { SHOTS.road.setup( c, 'bare' ); c.m.visible = false; c.m = moon( c, 0, 10, - 62, 11, 0xa8d8ff, 0.8 ); G.rim.value.set( 0x9fd8ff ); c.gg = c.rig( 'gangrim', 1.0, 6, Math.PI ); c.h.group.position.x = - 0.7; for ( let i = 0; i < 5; i ++ ) { const r = c.rig( 'wraith', ( i % 2 ? 0.7 : - 0.7 ), 9 + i * 1.3, Math.PI, 1 ); r.a.speed = 1; c.gh.push( r ); } c.h.group.rotation.y = 0; c.gg.group.rotation.y = 0; for ( const g of c.gh ) g.group.rotation.y = 0; }, tick( c, t, dt ) { const z = - 6 + t * 1.3; c.h.group.position.z = z; c.gg.group.position.z = z - 0.3; Object.assign( c.h.a, { run: 0.45, speed: 2 } ); Object.assign( c.gg.a, { run: 0.4, speed: 2 } ); c.gh.forEach( ( g, i ) => { g.group.position.set( ( i % 3 - 1 ) * 1.1, 0.1, z - 2.4 - i * 1.05 ); } ); c.fx.glow.push( - 0.7, 1.35, z + 0.55, 1.1, 0.4, 1, 1, 0.8 ); c.sun( 5, 8, z + 7 ); c.eng.sun.target.position.z = z; G.player.value.set( 0, 0, z ); const k = es( t / 8 ); c.cam( L( - 2.6, 0.6, k ), L( 1.0, 2.6, k ), z + L( 4, 7.5, k ), 0, 1.4, z - 2, 40 ); } },

	fin: { T: 5.5, title: 1, cap: '<b>황천역행</b><p>끝 — 그리고, 다시 거스를 이에게</p>', setup( c ) { c.w.light( c.eng, BIOMES[ 0 ] ); }, tick( c, t ) { c.cam( 0, - 4, 12 - t * 0.5, 0, - 8, - 6 ); for ( let i = 0; i < 2; i ++ ) c.fx.spawn( rnd( - 9, 9 ), - 7.8, rnd( - 12, 6 ), 0, 0.9, 0, 3, 0.2, 1, 0.8, 0.45, 0.2 ); } },
};
export const lengthOf = f => FILMS[ f ].map( s => SHOTS[ s ].T );

/** film score, laid out against the shot times */
export async function score( film ) {

	const T = lengthOf( film ), at = T.map( ( _, i ) => T.slice( 0, i ).reduce( ( a, b ) => a + b, 0 ) ), len = T.reduce( ( a, b ) => a + b, 0 ), c = new OfflineAudioContext( 2, Math.ceil( len * 44100 ), 44100 ), o = bus( c, c.destination, 0.45 ), P = ( t, ms, g = 0.22, v = 0.5 ) => ms.forEach( ( m, i ) => m && I.pluck( c, o, t + i * g, m, v, i % 3 === 0 ? 1.5 : 0 ) );
	const drums = ( a, b, bpm, v ) => { const q = 60 / bpm / 3; for ( let t = a, i = 0; t < b - 0.1; t += q, i ++ ) { const s = i % 12, w = { 0: 1, 3: 0.5, 5: 0.45, 6: 0.85, 9: 0.55, 10: 0.4 }[ s ]; if ( w ) I.drum( c, o, t, w * v, s % 6 ? 90 : 52, 0.35 ); if ( i % 3 === 0 ) I.bass( c, o, t, s < 6 ? 38 : 41, q * 2.6, 0.2 * v ); I.hit( c, o, t, 0.05 * v, 6000, 0.04 ); } };
	if ( film === 'intro' ) {

		I.pad( c, o, 0, [ 50, 57, 62 ], at[ 3 ] + 1, 0.05, 600 ); P( 0.8, [ 62, 65, 69, 67, 65, 62, 0, 60, 62 ], 0.42 ); I.flute( c, o, 3.6, 74, 2.6 ); P( at[ 1 ] + 0.3, [ 62, 0, 69, 67, 0, 65, 67, 69, 72, 0, 69, 67, 65 ], 0.4 ); I.flute( c, o, at[ 1 ] + 1, 77, 2.2 ); I.flute( c, o, at[ 1 ] + 3.4, 74, 3.4 ); for ( let t = at[ 1 ]; t < at[ 2 ]; t += 1.3 ) I.drum( c, o, t, 0.4, 55, 0.7 );
		P( at[ 2 ] + 0.2, [ 74, 77, 81, 86, 81, 77, 74, 72, 74, 77, 81, 84, 86 ], 0.26, 0.42 ); I.flute( c, o, at[ 2 ] + 2.6, 81, 3.8, 0.12 );
		I.gong( c, o, at[ 3 ], 0.6, 65, 6 ); I.pad( c, o, at[ 3 ], [ 38, 44, 50 ], 8.2, 0.09, 500 ); for ( let i = 0; i < 6; i ++ ) I.drum( c, o, at[ 3 ] + 0.6 + i * 1.2, 0.8, 42, 0.9 ); I.gong( c, o, at[ 3 ] + 3.4, 0.7, 49, 5 );
		drums( at[ 4 ], at[ 6 ], 132, 0.8 ); I.drum( c, o, at[ 4 ] + 1.2, 1, 36, 1 ); I.hit( c, o, at[ 4 ] + 1.2, 0.8, 280, 0.9, 'lowpass' ); I.hit( c, o, at[ 5 ] + 1.2, 0.6, 240, 1.4, 'lowpass' ); I.pad( c, o, at[ 4 ], [ 38, 45, 50 ], 5.6, 0.07, 1100 ); I.flute( c, o, at[ 6 ] + 0.3, 81, 2, 0.12 ); I.drum( c, o, at[ 6 ], 0.9, 40, 1.2 );
		drums( at[ 7 ], at[ 8 ], 146, 1 ); for ( const t of [ 0.75, 1.45, 2.2, 3.2 ] ) { I.hit( c, o, at[ 7 ] + t, 0.5, 1600, 0.2 ); I.hit( c, o, at[ 7 ] + t + 0.04, 0.35, 5000, 0.14 ); } I.gong( c, o, at[ 7 ] + 4.1, 0.6, 98, 4 ); P( at[ 7 ], [ 62, 65, 67, 69, 72, 69, 74, 77, 74, 72, 69, 67, 69, 72, 74, 77, 79, 81, 79, 77, 81, 84, 86 ], 0.205, 0.45 );
		I.gong( c, o, at[ 8 ] + 1.7, 0.8, 65, 5 ); I.drum( c, o, at[ 8 ] + 1.7, 1, 38, 1.4 ); I.pad( c, o, at[ 8 ], [ 50, 57, 62, 65 ], 7, 0.06, 900 ); I.flute( c, o, at[ 8 ] + 2.2, 86, 3.2, 0.1 ); P( at[ 8 ] + 2, [ 62, 69, 74, 77, 81 ], 0.3 );

	} else {

		I.pad( c, o, 0, [ 50, 57, 62 ], at[ 1 ] + 0.6, 0.06, 900 ); I.gong( c, o, 0.2, 0.5, 98, 5 ); P( 1, [ 62, 65, 69, 74, 72, 69, 74, 77, 81 ], 0.55 ); I.flute( c, o, 3, 81, 3.6 );
		I.pad( c, o, at[ 1 ], [ 53, 57, 60, 65 ], 8.4, 0.06, 1000 ); P( at[ 1 ] + 0.4, [ 65, 69, 72, 77, 76, 72, 69, 72, 0, 74, 72, 69, 65 ], 0.52 ); I.flute( c, o, at[ 1 ] + 3.6, 84, 3.8, 0.11 ); I.pad( c, o, at[ 2 ], [ 50, 57, 62 ], 8.4, 0.06, 800 ); for ( let i = 0; i < 6; i ++ ) I.drum( c, o, at[ 2 ] + i * 1.3, 0.45, 52, 0.8 ); P( at[ 2 ] + 0.2, [ 62, 69, 67, 65, 62, 65, 67, 72, 69, 0, 74, 72, 69 ], 0.54 ); I.flute( c, o, at[ 2 ] + 2.6, 77, 2.4 ); I.flute( c, o, at[ 2 ] + 5, 74, 2.8 ); I.gong( c, o, at[ 3 ] + 1.4, 0.6, 65, 4 ); I.pad( c, o, at[ 3 ], [ 50, 57, 62, 66 ], 5.4, 0.06, 900 ); P( at[ 3 ] + 1.4, [ 62, 66, 69, 74, 78, 81 ], 0.3 );

	}
	return toWav( await c.startRendering(), 1.2 );

}
export function toWav( b, fade ) {

	const n = b.length, v = new DataView( new ArrayBuffer( 44 + n * 4 ) ), S = ( p, s ) => { for ( let i = 0; i < 4; i ++ ) v.setUint8( p + i, s.charCodeAt( i ) ); }; S( 0, 'RIFF' ); v.setUint32( 4, 36 + n * 4, true ); S( 8, 'WAVE' ); S( 12, 'fmt ' ); v.setUint32( 16, 16, true ); v.setUint16( 20, 1, true ); v.setUint16( 22, 2, true ); v.setUint32( 24, 44100, true ); v.setUint32( 28, 176400, true ); v.setUint16( 32, 4, true ); v.setUint16( 34, 16, true ); S( 36, 'data' ); v.setUint32( 40, n * 4, true );
	const l = b.getChannelData( 0 ), r = b.getChannelData( 1 ); for ( let i = 0; i < n; i ++ ) { const e = fade ? Math.min( 1, ( n - i ) / 44100 / fade ) : 1; v.setInt16( 44 + i * 4, clamp( l[ i ] * e, - 1, 1 ) * 32767, true ); v.setInt16( 46 + i * 4, clamp( r[ i ] * e, - 1, 1 ) * 32767, true ); }
	const u = new Uint8Array( v.buffer ); let s = ''; for ( let i = 0; i < u.length; i += 32768 ) s += String.fromCharCode.apply( null, u.subarray( i, i + 32768 ) ); return btoa( s );

}
