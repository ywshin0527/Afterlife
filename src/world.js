import { THREE, G, Builder, envMat, floorMat, floorTex, sph, half, box, cyl, cone, tor, lathe, horn, slab, objF, objC, rnd } from './core.js';
import { noiseTex } from './fx.js';
import { attribute, texture, positionWorld, positionGeometry, uniform, vec2, vec3, vec4, float, smoothstep, mix, uv, length, sin, cos, cameraProjectionMatrix, cameraViewMatrix, fract, step } from 'three/tsl';

const PI = Math.PI;
export const BIOMES = [
	{ key: 'river', name: '삼도천', hanja: '三途川', stone: [ '#414a5e', '#4c566c', '#384054' ], line: '#141a30', deco: '#7fd8e8', wall: 0x34406a, wall2: 0x222a4a, wood: 0x5a2444, trim: 0x49c8c0, glow: 0x5ff0ff, gold: 0xb8a878, sky: [ 0x0a1838, 0x1c6a88, 0x7ff0ff ], sun: 0xdce4ff, sunI: 2.5, hemi: [ 0xa8b4e8, 0x3a3450, 1.7 ], rim: 0x7fd0ff, lamp: 0xffa868, ember: 0x8ff4ff, fog: 0x0a1230 },
	{ key: 'fire', name: '화탕지옥', hanja: '火湯地獄', stone: [ '#4d3238', '#5a3a3c', '#412a33' ], line: '#1a0c12', deco: '#ff9a40', wall: 0x5a3238, wall2: 0x38202a, wood: 0x2a1a22, trim: 0xff8a30, glow: 0xff7a20, gold: 0xc89048, sky: [ 0x3a0804, 0xc83408, 0xffc040 ], sun: 0xffe0c8, sunI: 2.6, hemi: [ 0xe0a898, 0x4a2830, 1.6 ], rim: 0xff9048, lamp: 0xffd080, ember: 0xff8a30, fog: 0x200808 },
	{ key: 'court', name: '염라전', hanja: '閻羅殿', stone: [ '#3c2c48', '#48355a', '#32243e' ], line: '#120a1a', deco: '#f0bc50', wall: 0x8a1c30, wall2: 0x3a1830, wood: 0xa8202c, trim: 0x2f9f80, glow: 0xffc860, gold: 0xf0bc50, sky: [ 0x14061e, 0x5a1048, 0xe04070 ], sun: 0xffe0c0, sunI: 2.7, hemi: [ 0xc8b0e0, 0x40283a, 1.7 ], rim: 0xffb868, lamp: 0xffc890, ember: 0xffc860, fog: 0x14081e },
	{ key: 'hub', name: '망각의 나루', hanja: '忘却津', stone: [ '#40485c', '#4a546a', '#383f52' ], line: '#181c2a', deco: '#ffc070', wall: 0x4a4a62, wall2: 0x2c2c42, wood: 0x6a3428, trim: 0x3f8a80, glow: 0xffb050, gold: 0xd0a050, sky: [ 0x0c1024, 0x2a2c60, 0x9080d8 ], sun: 0xffe2c0, sunI: 2.5, hemi: [ 0x9fa0e0, 0x3a2a40, 1.8 ], rim: 0xffc080, lamp: 0xffb070, ember: 0xffd080, fog: 0x0c1024 },
];

function paintFloor( B ) {

	const S = 2048, c = document.createElement( 'canvas' ); c.width = c.height = S;
	const g = c.getContext( '2d' ), u = S / 40;
	g.fillStyle = B.stone[ 0 ]; g.fillRect( 0, 0, S, S );
	for ( let y = 0, r = 0; y < 40; y += 2, r ++ ) for ( let x = - 1.5 * ( r % 2 ); x < 40; x += 3 ) {

		g.fillStyle = B.stone[ Math.random() * 3 | 0 ]; g.fillRect( x * u, y * u, 3 * u, 2 * u );
		const q = g.createLinearGradient( 0, y * u, 0, ( y + 2 ) * u ); q.addColorStop( 0, 'rgba(255,255,255,.09)' ); q.addColorStop( 0.15, 'rgba(255,255,255,0)' ); q.addColorStop( 1, 'rgba(0,0,0,.28)' );
		g.fillStyle = q; g.fillRect( x * u, y * u, 3 * u, 2 * u );
		g.strokeStyle = B.line; g.lineWidth = 5; g.strokeRect( x * u, y * u, 3 * u, 2 * u );
		if ( Math.random() < 0.35 ) { g.lineWidth = 2.5; g.beginPath(); let px = ( x + rnd( 3 ) ) * u, py = y * u; g.moveTo( px, py ); for ( let i = 0; i < 5; i ++ ) { px += rnd( - 26, 26 ); py += rnd( 8, 24 ); g.lineTo( px, py ); } g.stroke(); }

	}
	// brushed grime
	for ( let i = 0; i < 260; i ++ ) { g.strokeStyle = `rgba(${ Math.random() < 0.5 ? '0,0,0' : '255,255,255' },${ rnd( 0.02, 0.06 ) })`; g.lineWidth = rnd( 6, 40 ); g.beginPath(); const x = rnd( S ), y = rnd( S ); g.moveTo( x, y ); g.quadraticCurveTo( x + rnd( - 90, 90 ), y + rnd( - 90, 90 ), x + rnd( - 200, 200 ), y + rnd( - 60, 60 ) ); g.stroke(); }
	// ritual emblem
	g.translate( S / 2, S / 2 );
	g.fillStyle = B.line; g.globalAlpha = 0.55; g.beginPath(); g.arc( 0, 0, 5.2 * u, 0, 7 ); g.fill(); g.globalAlpha = 0.85;
	g.strokeStyle = g.fillStyle = B.deco; g.lineWidth = 7; for ( const r of [ 5.1, 4.8, 2.5 ] ) { g.beginPath(); g.arc( 0, 0, r * u, 0, 7 ); g.stroke(); }
	for ( let i = 0; i < 16; i ++ ) { g.save(); g.rotate( i / 16 * PI * 2 ); g.lineWidth = 5; g.beginPath(); g.moveTo( 0, - 2.6 * u ); g.quadraticCurveTo( 0.75 * u, - 3.5 * u, 0, - 4.6 * u ); g.quadraticCurveTo( - 0.75 * u, - 3.5 * u, 0, - 2.6 * u ); g.stroke(); g.restore(); }
	g.beginPath(); g.arc( 0, 0, 1.9 * u, PI / 2, PI * 1.5 ); g.arc( 0, - 0.95 * u, 0.95 * u, - PI / 2, PI / 2 ); g.arc( 0, 0.95 * u, 0.95 * u, - PI / 2, PI / 2, true ); g.fill(); g.beginPath(); g.arc( 0, 0, 1.9 * u, 0, 7 ); g.stroke();
	g.font = `${ 0.9 * u }px "Song Myung", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
	'乾兌離震巽坎艮坤'.split( '' ).forEach( ( ch, i ) => { g.save(); g.rotate( i / 8 * PI * 2 ); g.globalAlpha = 0.5; g.fillText( ch, 0, - 6.2 * u ); g.restore(); } );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false;
	return t;

}

/* ---- stylised props ---- */
function pillar( b, B, x, z, h = 4.6, r = 0.42 ) {

	b.add( cyl( r * 1.5, r * 1.7, 0.35, 8 ), B.wall, { p: [ x, 0.17, z ], c2: B.wall2 } );
	b.add( cyl( r, r * 1.05, h, 12 ), B.wood, { p: [ x, h / 2 + 0.3, z ] } );
	for ( const y of [ 0.7, h - 0.2 ] ) b.add( cyl( r * 1.12, r * 1.12, 0.16, 12 ), B.gold, { p: [ x, y, z ] } );
	b.add( box( r * 3.6, 0.28, r * 1.3 ), B.trim, { p: [ x, h + 0.42, z ] } ); b.add( box( r * 1.3, 0.28, r * 3.6 ), B.trim, { p: [ x, h + 0.66, z ] } );

}
function lantern( b, B, x, z ) { // stone lantern (석등)

	b.add( cyl( 0.5, 0.62, 0.28, 8 ), B.wall, { p: [ x, 0.14, z ] } ); b.add( cyl( 0.17, 0.22, 0.9, 8 ), B.wall, { p: [ x, 0.7, z ] } ); b.add( cyl( 0.44, 0.26, 0.2, 8 ), B.wall, { p: [ x, 1.2, z ] } );
	b.add( cyl( 0.27, 0.27, 0.46, 8 ), B.glow, { p: [ x, 1.5, z ], glow: 1.1 } ); for ( let i = 0; i < 4; i ++ ) b.add( box( 0.1, 0.48, 0.1 ), B.wall2, { p: [ x + Math.cos( i * PI / 2 + 0.78 ) * 0.29, 1.5, z + Math.sin( i * PI / 2 + 0.78 ) * 0.29 ] } );
	b.add( lathe( [ [ 0.66, 0 ], [ 0.62, 0.08 ], [ 0.3, 0.24 ], [ 0.09, 0.34 ], [ 0.12, 0.44 ], [ 0, 0.55 ] ], 8 ), B.wall, { p: [ x, 1.74, z ] } );

}
function tree( b, B, x, y, z, s = 1 ) { // dead spirit tree

	const br = ( p, d, l, r, n ) => { const e = p.map( ( v, i ) => v + d[ i ] * l ), m = p.map( ( v, i ) => ( v + e[ i ] ) / 2 + rnd( - 0.14, 0.14 ) * l ); b.add( horn( [ p, m, e ], r, r * 0.45, 5, 6 ), B.wall2 ); if ( n ) for ( let i = 0; i < 2 + ( n > 1 ? 1 : 0 ); i ++ ) br( e, [ d[ 0 ] + rnd( - 0.9, 0.9 ), d[ 1 ] * 0.7 + rnd( 0.4 ), d[ 2 ] + rnd( - 0.9, 0.9 ) ], l * 0.66, r * 0.5, n - 1 ); else for ( let i = 0; i < 2; i ++ ) b.add( sph( 0.11 * s, 6, 5 ), B.glow, { p: [ e[ 0 ] + rnd( - 0.25, 0.25 ), e[ 1 ] + rnd( - 0.25, 0.25 ), e[ 2 ] ], glow: 0.8 } ); };
	br( [ x, y, z ], [ 0.1, 1, 0 ], 1.6 * s, 0.28 * s, 3 );

}
export function roof( b, B, x, y, z, w, d, col = 0x26304a ) { // sweeping giwa roof

	const n = 14; for ( const e of [ 1, - 1 ] ) for ( let i = 0; i < n; i ++ ) { const k = i / ( n - 1 ) * 2 - 1, lift = k * k * 0.5, X = x + k * w / 2; b.add( horn( [ [ X, y + 1.1 + lift * 0.4, z ], [ X, y + 0.42 + lift * 0.6, z + e * d * 0.3 ], [ X, y + 0.12 + lift, z + e * d * 0.56 ] ], w / n * 0.62, w / n * 0.62, 5, 6 ), i % 2 ? col : B.wall2 ); }
	b.add( horn( [ [ x - w * 0.54, y + 1.5, z ], [ x, y + 1.16, z ], [ x + w * 0.54, y + 1.5, z ] ], 0.17, 0.17, 12, 6 ), col ); b.add( horn( [ [ x - w * 0.54, y + 1.5, z ], [ x - w * 0.6, y + 1.95, z ] ], 0.17, 0.03, 4, 6 ), B.gold ); b.add( horn( [ [ x + w * 0.54, y + 1.5, z ], [ x + w * 0.6, y + 1.95, z ] ], 0.17, 0.03, 4, 6 ), B.gold );

}

export class World {

	constructor( scene ) {

		this.scene = scene; this.floors = BIOMES.map( paintFloor ); this.room = null;
		// flowing abyss below the arena: two samples of a tiny noise texture
		this.cA = uniform( new THREE.Color() ); this.cB = uniform( new THREE.Color() ); this.cC = uniform( new THREE.Color() );
		const m = this.skyMat = new THREE.MeshBasicNodeMaterial( { depthWrite: false } ), p = positionWorld.xz;
		const n1 = texture( noiseTex, p.mul( 0.022 ).add( vec2( G.time.mul( 0.012 ), G.time.mul( 0.02 ) ) ) ).r, n2 = texture( noiseTex, p.mul( 0.05 ).add( n1.mul( 0.35 ) ).sub( vec2( 0, G.time.mul( 0.03 ) ) ) ).r;
		const v = n1.mul( n2 ).mul( 1.6 ), far = smoothstep( 62, 14, length( p ) );
		m.colorNode = mix( mix( this.cA, this.cB, smoothstep( 0.22, 0.6, v ) ), this.cC, smoothstep( 0.5, 0.78, v ).mul( 0.9 ) ).mul( far.mul( 0.85 ).add( 0.1 ) );
		this.sky = new THREE.Mesh( new THREE.PlaneGeometry( 180, 180 ).rotateX( - PI / 2 ), m ); this.sky.position.y = - 8; this.sky.renderOrder = - 5; scene.add( this.sky );
		// drifting embers: animated entirely in the vertex shader
		const N = 110, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry( 1, 1 ), seed = new Float32Array( N * 4 ).map( Math.random );
		g.index = q.index; g.setAttribute( 'position', q.attributes.position ); g.setAttribute( 'uv', q.attributes.uv ); g.setAttribute( 'normal', q.attributes.normal ); g.setAttribute( 'seed', new THREE.InstancedBufferAttribute( seed, 4 ) ); g.instanceCount = N;
		const em = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } ), s = attribute( 'seed', 'vec4' ); this.cE = uniform( new THREE.Color() );
		const life = fract( s.y.add( G.time.mul( s.w.mul( 0.05 ).add( 0.03 ) ) ) );
		const wp = vec3( s.x.sub( 0.5 ).mul( 44 ).add( sin( G.time.mul( 0.7 ).add( s.w.mul( 20 ) ) ) ).add( G.player.x ), life.mul( 15 ).sub( 6 ), s.z.sub( 0.5 ).mul( 38 ).add( cos( G.time.mul( 0.5 ).add( s.x.mul( 20 ) ) ) ).add( G.player.z ) );
		em.vertexNode = cameraProjectionMatrix.mul( cameraViewMatrix.mul( vec4( wp, 1 ) ).add( vec4( positionGeometry.xy.mul( s.w.mul( 0.16 ).add( 0.07 ) ), 0, 0 ) ) );
		em.colorNode = this.cE.mul( smoothstep( 1, 0, length( uv().sub( 0.5 ) ).mul( 2 ) ) ).mul( sin( life.mul( PI ) ) ).mul( 1.6 ); em.opacityNode = float( 1 );
		this.embers = new THREE.Mesh( g, em ); this.embers.frustumCulled = false; scene.add( this.embers );
		// portal surface
		const pm = this.portalMat = new THREE.MeshBasicNodeMaterial( { transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false } ), c = uv().sub( vec2( 0.5, 0.4 ) );
		const sw = texture( noiseTex, vec2( length( c ).mul( 0.9 ).sub( G.time.mul( 0.12 ) ), c.x.mul( 0.7 ).add( c.y.mul( 0.4 ) ) ) ).r;
		pm.colorNode = objC( 'c' ).mul( smoothstep( 0.3, 0.85, sw ).mul( 1.9 ).add( 0.28 ) ).mul( objF( 'on' ) ); pm.opacityNode = float( 1 );

	}

	light( eng, B ) {

		this.cA.value.set( B.sky[ 0 ] ); this.cB.value.set( B.sky[ 1 ] ); this.cC.value.set( B.sky[ 2 ] ); this.cE.value.set( B.ember );
		eng.sun.color.set( B.sun ); eng.sun.intensity = B.sunI; eng.hemi.color.set( B.hemi[ 0 ] ); eng.hemi.groundColor.set( B.hemi[ 1 ] ); eng.hemi.intensity = B.hemi[ 2 ];
		G.rim.value.set( B.rim ); G.lamp.value.set( B.lamp ); eng.scene.background = ( this.bg ??= new THREE.Color() ).set( B.fog ).multiplyScalar( 0.5 );

	}

	clear() { if ( ! this.room ) return; for ( const o of this.room.objs ) { this.scene.remove( o ); o.userData.dispose?.(); if ( o.isMesh ) o.geometry.dispose(); } this.room = null; }

	/** octagonal arena; returns colliders and door slots */
	build( eng, bi, { hx = 12, hz = 9.5, cut = 4, layout = 0, doors = 2, kind = 'combat' } = {} ) {

		this.clear();
		const B = BIOMES[ bi ], R = this.room = { B, bi, hx, hz, cut, cols: [], doors: [], objs: [], lamps: [] }, b = new Builder();
		this.light( eng, B ); floorTex.value = this.floors[ bi ];
		const oct = ( e = 0 ) => [ [ - hx - e + cut, - hz - e ], [ hx + e - cut, - hz - e ], [ hx + e, - hz - e + cut ], [ hx + e, hz + e - cut ], [ hx + e - cut, hz + e ], [ - hx - e + cut, hz + e ], [ - hx - e, hz + e - cut ], [ - hx - e, - hz - e + cut ] ];
		const sh = new THREE.Shape( oct( 0.6 ).map( p => new THREE.Vector2( p[ 0 ], - p[ 1 ] ) ) );
		const fl = new THREE.Mesh( new THREE.ShapeGeometry( sh ).rotateX( - PI / 2 ), floorMat ); fl.receiveShadow = true;
		// cliff
		const cliff = new THREE.ExtrudeGeometry( sh, { depth: 7, bevelEnabled: false } ).rotateX( - PI / 2 ).translate( 0, - 7.02, 0 ); b.add( cliff, B.wall, { c2: B.wall2 } );
		const E = oct( 0.45 );
		for ( let i = 0; i < 8; i ++ ) {

			const [ x0, z0 ] = E[ i ], [ x1, z1 ] = E[ ( i + 1 ) % 8 ], len = Math.hypot( x1 - x0, z1 - z0 ), yaw = Math.atan2( - ( z1 - z0 ), x1 - x0 ), mx = ( x0 + x1 ) / 2, mz = ( z0 + z1 ) / 2, back = i === 0 || i === 1 || i === 7;
			b.add( box( len + 0.3, back ? 0.5 : 0.32, 0.62 ), B.wall, { p: [ mx, back ? 0.25 : 0.12, mz ], r: [ 0, yaw, 0 ] } );
			const n = Math.max( 2, Math.round( len / 3.4 ) );
			if ( back ) {

				b.add( box( len, 2.5, 0.25 ), B.wall, { p: [ mx, 1.7, mz ], r: [ 0, yaw, 0 ], c2: B.wall2 } );
				b.add( box( len, 0.2, 0.42 ), B.trim, { p: [ mx, 3.0, mz ], r: [ 0, yaw, 0 ] } ); b.add( box( len, 0.12, 0.36 ), B.gold, { p: [ mx, 0.72, mz ], r: [ 0, yaw, 0 ] } );
				for ( let k = 0; k <= n; k ++ ) { const t = k / n; pillar( b, B, x0 + ( x1 - x0 ) * t, z0 + ( z1 - z0 ) * t, 3.3, 0.28 ); }
				for ( let k = 0; k < n; k ++ ) { // glowing lattice windows

					const t = ( k + 0.5 ) / n, x = x0 + ( x1 - x0 ) * t, z = z0 + ( z1 - z0 ) * t, ny = [ Math.sin( yaw ), Math.cos( yaw ) ];
					b.add( box( 1.5, 1.45, 0.05 ), B.glow, { p: [ x + ny[ 0 ] * 0.13, 1.85, z + ny[ 1 ] * 0.13 ], r: [ 0, yaw, 0 ], glow: 0.38, c2: B.wall2 } );
					for ( let j = - 2; j <= 2; j ++ ) { b.add( box( 0.06, 1.5, 0.08 ), B.wood, { p: [ x + ny[ 0 ] * 0.16 + Math.cos( yaw ) * j * 0.33, 1.85, z + ny[ 1 ] * 0.16 - Math.sin( yaw ) * j * 0.33 ], r: [ 0, yaw, 0 ] } ); b.add( box( 1.5, 0.05, 0.08 ), B.wood, { p: [ x + ny[ 0 ] * 0.16, 1.85 + j * 0.33, z + ny[ 1 ] * 0.16 ], r: [ 0, yaw, 0 ] } ); }

				}

			} else if ( i !== 4 ) for ( let k = 1; k < n; k ++ ) { const t = k / n, x = x0 + ( x1 - x0 ) * t, z = z0 + ( z1 - z0 ) * t; b.add( cyl( 0.15, 0.2, 0.9, 8 ), B.wall, { p: [ x, 0.45, z ] } ); b.add( sph( 0.17, 8, 6 ), B.gold, { p: [ x, 0.98, z ] } ); }

		}
		for ( const [ x, z ] of [ E[ 2 ], E[ 7 ], E[ 3 ], E[ 6 ] ] ) { lantern( b, B, x * 0.94, z * 0.94 ); R.lamps.push( [ x * 0.94, z * 0.94 ] ); R.cols.push( [ x * 0.94, z * 0.94, 0.65 ] ); }
		// scenery beyond the edge
		tree( b, B, - hx - 3.5, - 3, - hz - 1, 1.5 ); tree( b, B, hx + 3.2, - 3.5, - hz + 1, 1.7 );
		for ( let i = 0; i < 9; i ++ ) { const a = rnd( PI * 2 ), r = rnd( 1.35, 1.9 ), s = rnd( 0.7, 2.4 ); b.add( new THREE.DodecahedronGeometry( s, 0 ), B.wall, { p: [ Math.cos( a ) * hx * r, - rnd( 3.5, 7 ), Math.sin( a ) * hz * r ], r: [ rnd( 3 ), rnd( 3 ), 0 ], s: [ 1, rnd( 0.8, 1.8 ), 1 ], c2: B.wall2 } ); }
		for ( const e of [ - 1, 1 ] ) { const x = e * ( hx + 8 ), z = - hz - 5; b.add( box( 5, 5, 4 ), B.wall2, { p: [ x, - 3, z ] } ); for ( const k of [ - 1, 1 ] ) b.add( cyl( 0.25, 0.25, 4, 8 ), B.wood, { p: [ x + k * 1.9, 0, z + 1.7 ] } ); b.add( box( 3.2, 1.6, 0.1 ), B.glow, { p: [ x, - 0.2, z + 2.05 ], glow: 0.7 } ); roof( b, B, x, 1.2, z, 6.6, 5.4 ); }
		// obstacles
		const L = [ [], [ [ - 5, - 2 ], [ 5, - 2 ], [ - 5, 3.6 ], [ 5, 3.6 ] ], [ [ 0, 0 ], [ - 7, 0 ], [ 7, 0 ] ], [ [ - 4.4, 0 ], [ 4.4, 0 ] ], [ [ - 6, - 3.5 ], [ 6, 3.5 ], [ - 2.5, 3.5 ], [ 2.5, - 3.5 ] ] ][ layout ] || [];
		for ( const [ x, z ] of L ) {

			R.cols.push( [ x, z, 0.85 ] );
			if ( bi === 1 ) { b.add( lathe( [ [ 0, 0.1 ], [ 0.6, 0.12 ], [ 0.95, 0.6 ], [ 0.92, 1.1 ], [ 1.05, 1.25 ], [ 0.85, 1.25 ], [ 0.78, 0.95 ], [ 0, 0.9 ] ], 14 ), 0x4a4450, { p: [ x, 0, z ] } ); b.add( cyl( 0.8, 0.8, 0.05, 14 ), B.glow, { p: [ x, 1.05, z ], glow: 1 } ); for ( let i = 0; i < 3; i ++ ) b.add( cone( 0.16, 0.5, 6 ), 0x4a4450, { p: [ x + Math.cos( i * 2.1 ) * 0.7, 0.15, z + Math.sin( i * 2.1 ) * 0.7 ], r: [ PI, 0, 0 ] } ); R.lamps.push( [ x, z ] ); }
			else if ( bi === 2 ) { b.add( cyl( 0.7, 0.85, 0.5, 8 ), B.wall2, { p: [ x, 0.25, z ] } ); b.add( cyl( 0.52, 0.55, 2.2, 12 ), B.wood, { p: [ x, 1.6, z ] } ); b.add( horn( Array.from( { length: 14 }, ( _, i ) => [ x + Math.cos( i * 0.9 ) * 0.58, 0.55 + i * 0.165, z + Math.sin( i * 0.9 ) * 0.58 ] ), 0.14, 0.05, 40, 6 ), B.gold, { glow: 0.12 } ); b.add( cyl( 0.75, 0.6, 0.3, 8 ), B.gold, { p: [ x, 2.8, z ] } ); b.add( sph( 0.4 ), B.glow, { p: [ x, 3.2, z ], glow: 1 } ); }
			else { b.add( cyl( 0.75, 0.95, 0.4, 7 ), B.wall, { p: [ x, 0.2, z ] } ); b.add( slab( [ [ - 0.55, 0 ], [ 0.55, 0 ], [ 0.6, 1.5 ], [ 0.35, 2.0 ], [ 0, 2.12 ], [ - 0.42, 1.9 ], [ - 0.6, 1.5 ] ], 0.5, 0.06 ), B.wall, { p: [ x, 0.35, z ], r: [ 0, rnd( - 0.3, 0.3 ), 0 ], c2: B.wall2 } ); for ( let i = 0; i < 3; i ++ ) b.add( box( 0.34 - i * 0.05, 0.08, 0.06 ), B.glow, { p: [ x, 1.0 + i * 0.35, z + 0.32 ], glow: 1 } ); }

		}
		// gates
		const xs = doors === 0 ? [] : doors === 1 ? [ 0 ] : [ - 4.2, 4.2 ];
		for ( const x of xs ) {

			const z = - hz - 0.3;
			for ( const e of [ - 1, 1 ] ) { b.add( cyl( 0.27, 0.3, 4.1, 10 ), 0xb0202c, { p: [ x + e * 1.35, 2.05, z + 0.25 ] } ); b.add( cyl( 0.4, 0.46, 0.4, 8 ), B.wall, { p: [ x + e * 1.35, 0.2, z + 0.25 ] } ); }
			b.add( box( 3.7, 0.3, 0.45 ), B.trim, { p: [ x, 3.75, z + 0.25 ] } ); b.add( box( 3.3, 0.16, 0.5 ), B.gold, { p: [ x, 3.45, z + 0.25 ] } ); roof( b, B, x, 3.9, z + 0.15, 4.6, 2.4, 0x2c3654 ); b.add( box( 2.5, 3.3, 0.12 ), 0x08040c, { p: [ x, 1.65, z + 0.22 ] } );
			const pt = new THREE.Mesh( new THREE.PlaneGeometry( 2.3, 3.2 ), this.portalMat ); pt.position.set( x, 1.65, z + 0.32 ); pt.userData = { c: new THREE.Color( B.glow ), on: 0 }; this.scene.add( pt ); R.objs.push( pt );
			R.doors.push( { x, z: - hz + 0.55, portal: pt, open: false } );

		}
		const st = b.static(); this.scene.add( st, fl ); R.objs.push( st, fl );
		return R;

	}

	/** keep a circle inside the arena and outside obstacles; returns true when something was hit */
	collide( p, r, pillars = true ) {

		const R = this.room; let hit = false; const X = R.hx - r, Z = R.hz - r;
		if ( p.x > X ) { p.x = X; hit = true; } if ( p.x < - X ) { p.x = - X; hit = true; } if ( p.z > Z ) { p.z = Z; hit = true; } if ( p.z < - Z ) { p.z = - Z; hit = true; }
		const m = R.hx + R.hz - R.cut - r * 1.41, s = Math.abs( p.x ) + Math.abs( p.z ); if ( s > m ) { const d = ( s - m ) / 2; p.x -= Math.sign( p.x ) * d; p.z -= Math.sign( p.z ) * d; hit = true; }
		if ( pillars ) for ( const c of R.cols ) { const dx = p.x - c[ 0 ], dz = p.z - c[ 1 ], q = c[ 2 ] + r, d = dx * dx + dz * dz; if ( d < q * q ) { const l = Math.sqrt( d ) || 0.01; p.x = c[ 0 ] + dx / l * q; p.z = c[ 1 ] + dz / l * q; hit = true; } }
		return hit;

	}

}
