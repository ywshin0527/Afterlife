import { THREE, G, objF, objC, clamp, rnd } from './core.js';
import { attribute, uniform, uv, vec3, vec4, float, length, smoothstep, cameraProjectionMatrix, cameraViewMatrix, positionGeometry, positionWorld, sin, atan, abs, fract, max, step, mix, texture, vec2 } from 'three/tsl';

/** Immediate-mode instanced quads. push() during the frame, flush() once: always one draw call. */
class Quads {

	constructor( scene, max, mat, geo ) {

		const g = new THREE.InstancedBufferGeometry();
		g.index = geo.index; g.setAttribute( 'position', geo.attributes.position ); g.setAttribute( 'uv', geo.attributes.uv ); g.setAttribute( 'normal', geo.attributes.normal );
		this.a = new THREE.InstancedBufferAttribute( new Float32Array( max * 4 ), 4 ); this.c = new THREE.InstancedBufferAttribute( new Float32Array( max * 4 ), 4 );
		this.a.setUsage( THREE.DynamicDrawUsage ); this.c.setUsage( THREE.DynamicDrawUsage );
		g.setAttribute( 'iA', this.a ); g.setAttribute( 'iC', this.c );
		g.instanceCount = 1; this.g = g; this.max = max; this.n = 0;
		this.mesh = new THREE.Mesh( g, mat ); this.mesh.frustumCulled = false; scene.add( this.mesh );

	}
	push( x, y, z, s, r, g, b, a ) {

		if ( this.n >= this.max ) return;
		const i = this.n ++ * 4, A = this.a.array, C = this.c.array;
		A[ i ] = x; A[ i + 1 ] = y; A[ i + 2 ] = z; A[ i + 3 ] = s; C[ i ] = r; C[ i + 1 ] = g; C[ i + 2 ] = b; C[ i + 3 ] = a;

	}
	flush() {

		if ( ! this.n ) this.push( 0, - 99, 0, 0, 0, 0, 0, 0 ); // keep one off-screen instance so the pipeline stays warm
		this.a.clearUpdateRanges(); this.c.clearUpdateRanges();
		this.a.addUpdateRange( 0, this.n * 4 ); this.c.addUpdateRange( 0, this.n * 4 );
		this.a.needsUpdate = this.c.needsUpdate = true;
		this.g.instanceCount = this.n; this.n = 0;

	}

}

const iA = attribute( 'iA', 'vec4' ), iC = attribute( 'iC', 'vec4' );
const billboard = ( sx = 1, sy = 1 ) => cameraProjectionMatrix.mul( cameraViewMatrix.mul( vec4( iA.xyz, 1 ) ).add( vec4( positionGeometry.x.mul( iA.w ).mul( sx ), positionGeometry.y.mul( iA.w ).mul( sy ), 0, 0 ) ) );
const fxMat = ( add = true, o = {} ) => new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, ...o } );

/* seamless noise tile, sampled twice instead of evaluating noise per pixel */
export const noiseTex = ( () => {

	const N = 128, d = new Uint8Array( N * N * 4 ), oct = [ 4, 8, 16, 32 ].map( f => { const g = Array.from( { length: f * f }, Math.random ); return ( x, y ) => { const X = x * f, Y = y * f, i = X | 0, j = Y | 0, u = X - i, v = Y - j, s = t => t * t * ( 3 - 2 * t ), q = ( a, b ) => g[ ( b % f ) * f + a % f ], a = q( i, j ), b = q( i + 1, j ), c = q( i, j + 1 ), e = q( i + 1, j + 1 ); return ( a + ( b - a ) * s( u ) ) * ( 1 - s( v ) ) + ( c + ( e - c ) * s( u ) ) * s( v ); }; } );
	for ( let y = 0; y < N; y ++ ) for ( let x = 0; x < N; x ++ ) { let v = 0, a = 0.5; for ( const o of oct ) { v += o( x / N, y / N ) * a; a /= 2; } const i = ( y * N + x ) * 4; d[ i ] = d[ i + 1 ] = d[ i + 2 ] = v * 270; d[ i + 3 ] = 255; }
	const t = new THREE.DataTexture( d, N, N ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;

} )();

export class FX {

	constructor( scene ) {

		this.scene = scene;
		const q = new THREE.PlaneGeometry( 1, 1 ), flat = new THREE.PlaneGeometry( 1, 1 ).rotateX( - Math.PI / 2 );
		const r = length( uv().sub( 0.5 ) ).mul( 2 );
		let m = fxMat(); m.vertexNode = billboard();
		const core = smoothstep( 1, 0, r );
		m.colorNode = iC.rgb.mul( core.mul( core ) ).add( vec3( smoothstep( 0.42, 0.1, r ) ).mul( 0.7 ) ).mul( iC.a ); m.opacityNode = float( 1 );
		this.glow = new Quads( scene, 1400, m, q );
		m = fxMat( false ); m.positionNode = positionGeometry.mul( iA.w ).add( iA.xyz ); m.colorNode = iC.rgb; m.opacityNode = smoothstep( 1, 0.2, r ).mul( iC.a );
		m.polygonOffset = true; m.polygonOffsetFactor = - 1;
		this.blob = new Quads( scene, 120, m, flat );
		m = fxMat( true ); m.positionNode = positionGeometry.mul( iA.w ).add( iA.xyz ); m.colorNode = iC.rgb.mul( smoothstep( 0.72, 0.86, r ).mul( smoothstep( 1, 0.94, r ) ).mul( iC.a ).add( smoothstep( 1, 0, r ).mul( 0.3 ) ) ); m.opacityNode = float( 1 );
		this.ring = new Quads( scene, 60, m, flat );
		m = fxMat( false, { depthTest: false } ); m.vertexNode = billboard( 1, 0.1 );
		const bar = step( uv().x, iC.a ), edge = max( step( uv().x, 0.012 ), step( 0.988, uv().x ) ).max( step( abs( uv().y.sub( 0.5 ) ), 0.36 ).oneMinus() );
		m.colorNode = mix( mix( vec3( 0.05, 0.02, 0.05 ), iC.rgb, bar ), vec3( 0 ), edge ); m.opacityNode = float( 0.92 );
		this.bar = new Quads( scene, 40, m, q ); this.bar.mesh.renderOrder = 20;

		// particles: struct of arrays, no per-frame allocation
		const N = this.N = 1000; this.p = new Float32Array( N * 13 ); this.pi = 0;

		// slashes
		const arc = new THREE.RingGeometry( 0.3, 1, 40, 1, - 1.45 + Math.PI / 2 * 0, 2.9 ), P = arc.attributes.position, U = arc.attributes.uv;
		for ( let i = 0; i < P.count; i ++ ) { const a = Math.atan2( P.getY( i ), P.getX( i ) ), l = Math.hypot( P.getX( i ), P.getY( i ) ); U.setXY( i, ( a + 1.45 ) / 2.9, ( l - 0.3 ) / 0.7 ); P.setXYZ( i, Math.sin( a ) * l, 0, Math.cos( a ) * l ); }
		m = fxMat();
		const t = objF( 'p' ), hd = t.mul( 2.1 ), tail = smoothstep( hd.sub( 1.0 ), hd.sub( 0.05 ), uv().x ).mul( step( uv().x, hd ) ), rad = smoothstep( 0.25, 0.92, uv().y ).mul( smoothstep( 1, 0.95, uv().y ) );
		const streak = texture( noiseTex, vec2( uv().x.mul( 0.4 ), uv().y.mul( 2.2 ) ) ).r;
		m.colorNode = mix( objC( 'c' ), vec3( 1 ), smoothstep( 0.75, 0.95, uv().y ).mul( 0.8 ) ).mul( tail.mul( rad ).mul( streak.mul( 1.4 ).add( 0.5 ) ).mul( 2 ) ); m.opacityNode = float( 1 );
		this.slashes = this.pool( 10, () => { const s = new THREE.Mesh( arc, m ); s.userData = { p: 0, c: new THREE.Color() }; return s; } );

		// expanding shock rings
		const m2 = fxMat(), sp = objF( 'p' ), rr = length( uv().sub( 0.5 ) ).mul( 2 );
		m2.colorNode = objC( 'c' ).mul( smoothstep( sp.sub( 0.35 ), sp, rr ).mul( step( rr, sp ) ) ).mul( float( 1 ).sub( sp ).mul( 3 ) ); m2.opacityNode = float( 1 );
		this.waves = this.pool( 10, () => { const s = new THREE.Mesh( flat, m2 ); s.userData = { p: 0, c: new THREE.Color() }; return s; } );

		// telegraphs: circle + lane
		const tele = shape => {

			const mt = fxMat( false ), p = objF( 'p' ), u = uv(), d = shape ? max( abs( u.x.sub( 0.5 ) ).mul( 2 ), 0 ) : rr;
			const rim = shape ? max( step( 0.93, abs( u.x.sub( 0.5 ) ).mul( 2 ) ), step( 0.985, abs( u.y.sub( 0.5 ) ).mul( 2 ) ) ) : smoothstep( 0.9, 0.94, rr ).mul( step( rr, 1 ) );
			const fill = shape ? step( u.y, p ) : step( rr, p );
			const inside = shape ? float( 1 ) : step( rr, 1 );
			mt.colorNode = objC( 'c' ).mul( rim.mul( 1.4 ).add( 1 ) ); mt.opacityNode = rim.mul( 0.95 ).add( fill.mul( 0.34 ) ).add( 0.16 ).mul( inside ).mul( smoothstep( 0, 0.12, p ) );
			mt.polygonOffset = true; mt.polygonOffsetFactor = - 3; return mt;

		};
		const mc = tele( 0 ), ml = tele( 1 ), lane = new THREE.PlaneGeometry( 1, 1 ).rotateX( - Math.PI / 2 ).rotateY( Math.PI ).translate( 0, 0, 0.5 );
		this.circles = this.pool( 40, () => { const s = new THREE.Mesh( flat, mc ); s.userData = { p: 0, c: new THREE.Color() }; return s; } );
		this.lanes = this.pool( 24, () => { const s = new THREE.Mesh( lane, ml ); s.userData = { p: 0, c: new THREE.Color() }; return s; } );
		this.live = [];

	}

	pool( n, mk ) { const a = []; for ( let i = 0; i < n; i ++ ) { const m = mk(); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; this.scene.add( m ); a.push( m ); } return { a, i: 0 }; }
	next( P ) { for ( let k = 0; k < P.a.length; k ++ ) { P.i = ( P.i + 1 ) % P.a.length; if ( ! P.a[ P.i ].visible ) return P.a[ P.i ]; } return P.a[ P.i ]; }
	start( m, T, done ) { const old = this.live.findIndex( l => l.m === m ); if ( old >= 0 ) this.live.splice( old, 1 ); m.visible = true; m.userData.p = 0; const l = { m, t: 0, T, done }; this.live.push( l ); return l; }

	slash( x, y, z, yaw, size, color, T = 0.24, flip = 1, tilt = 0 ) { const m = this.next( this.slashes ); m.position.set( x, y, z ); m.rotation.set( 0, yaw, tilt, 'YXZ' ); m.scale.set( size * flip, 1, size ); m.userData.c.set( color ); return this.start( m, T ); }
	wave( x, z, r, color, T = 0.45, y = 0.08 ) { const m = this.next( this.waves ); m.position.set( x, y, z ); m.scale.set( r * 2, 1, r * 2 ); m.userData.c.set( color ); return this.start( m, T ); }
	circle( x, z, r, T, color = 0xff2a3a ) { const m = this.next( this.circles ); m.position.set( x, 0.05, z ); m.scale.set( r * 2, 1, r * 2 ); m.userData.c.set( color ); return this.start( m, T ); }
	lane( x, z, yaw, len, w, T, color = 0xff2a3a ) { const m = this.next( this.lanes ); m.position.set( x, 0.055, z ); m.rotation.y = yaw; m.scale.set( w, 1, len ); m.userData.c.set( color ); return this.start( m, T ); }
	cancel( l ) { const i = this.live.indexOf( l ); if ( i >= 0 ) { this.live.splice( i, 1 ); l.m.visible = false; } }
	clear() { for ( const l of this.live ) l.m.visible = false; this.live.length = 0; this.p.fill( 0 ); }

	/** life, size, rgb, drag, gravity */
	spawn( x, y, z, vx, vy, vz, life, size, r, g, b, drag = 3, grav = 0 ) { const p = this.p, i = this.pi * 13; this.pi = ( this.pi + 1 ) % this.N; p[ i ] = x; p[ i + 1 ] = y; p[ i + 2 ] = z; p[ i + 3 ] = vx; p[ i + 4 ] = vy; p[ i + 5 ] = vz; p[ i + 6 ] = life; p[ i + 7 ] = life; p[ i + 8 ] = size; p[ i + 9 ] = r; p[ i + 10 ] = g; p[ i + 11 ] = b; p[ i + 12 ] = grav ? - grav : drag; }
	burst( x, y, z, n, color, speed = 6, size = 0.3, life = 0.45, up = 2, grav = 9 ) { _c.set( color ); for ( let k = 0; k < n; k ++ ) { const a = rnd( 6.283 ), e = rnd( - 0.4, 1 ), v = speed * rnd( 0.35, 1 ); this.spawn( x, y, z, Math.cos( a ) * v, e * v * 0.6 + up, Math.sin( a ) * v, life * rnd( 0.6, 1.2 ), size * rnd( 0.5, 1.2 ), _c.r, _c.g, _c.b, 3, grav ); } }
	spark( x, y, z, color, size, life = 0.3 ) { _c.set( color ); this.spawn( x, y, z, 0, 0, 0, life, size, _c.r, _c.g, _c.b, 1 ); }
	bolt( x0, y0, z0, x1, y1, z1, color, size = 0.35 ) { _c.set( color ); const n = 16; let ox = 0, oz = 0; for ( let i = 0; i <= n; i ++ ) { const k = i / n, e = Math.sin( k * Math.PI ); ox = ox * 0.5 + rnd( - 0.4, 0.4 ); oz = oz * 0.5 + rnd( - 0.4, 0.4 ); this.spawn( x0 + ( x1 - x0 ) * k + ox * e, y0 + ( y1 - y0 ) * k, z0 + ( z1 - z0 ) * k + oz * e, 0, 0, 0, rnd( 0.12, 0.28 ), size * rnd( 0.7, 1.3 ), _c.r, _c.g, _c.b, 1 ); } }

	update( dt ) {

		for ( let i = this.live.length - 1; i >= 0; i -- ) { const l = this.live[ i ]; l.t += dt; l.m.userData.p = clamp( l.t / l.T, 0, 1 ); if ( l.t >= l.T ) { l.m.visible = false; this.live.splice( i, 1 ); } }
		const p = this.p;
		for ( let i = 0; i < p.length; i += 13 ) {

			if ( p[ i + 6 ] <= 0 ) continue;
			p[ i + 6 ] -= dt;
			const k = p[ i + 6 ] / p[ i + 7 ]; if ( k <= 0 ) continue;
			const d = p[ i + 12 ], f = Math.exp( - ( d > 0 ? d : 2 ) * dt );
			p[ i + 3 ] *= f; p[ i + 5 ] *= f; p[ i + 4 ] = p[ i + 4 ] * f + ( d < 0 ? d * dt : 0 );
			p[ i ] += p[ i + 3 ] * dt; p[ i + 1 ] += p[ i + 4 ] * dt; p[ i + 2 ] += p[ i + 5 ] * dt;
			if ( p[ i + 1 ] < 0.05 && d < 0 ) { p[ i + 1 ] = 0.05; p[ i + 4 ] *= - 0.4; }
			this.glow.push( p[ i ], p[ i + 1 ], p[ i + 2 ], p[ i + 8 ] * ( 0.35 + 0.65 * k ), p[ i + 9 ], p[ i + 10 ], p[ i + 11 ], Math.min( 1, k * 2 ) );

		}

	}
	flush() { this.glow.flush(); this.blob.flush(); this.ring.flush(); this.bar.flush(); }

}
const _c = new THREE.Color();
export const rgb = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
