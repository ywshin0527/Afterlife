import * as THREE from 'three/webgpu';
import { attribute, uniform, pass, screenUV, float, vec3, vec4, smoothstep, length, positionLocal, normalLocal, positionWorld, positionGeometry, normalView, normalWorld, positionViewDirection, saturate, sin, mix, dot, texture } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE };

/* ---------- renderer with automatic quality scaling ---------- */
export class Engine {

	constructor( canvas, opt = {} ) {

		const q = new URLSearchParams( location.search );
		let lost = false; try { lost = sessionStorage.getItem( 'webgl' ) === '1'; } catch { /* storage blocked */ }
		this.coarse = matchMedia( '(pointer: coarse)' ).matches;
		this.renderer = new THREE.WebGPURenderer( { canvas, antialias: ! this.coarse, powerPreference: 'high-performance', forceWebGL: lost || q.has( 'webgl' ) } );
		const r = this.renderer;
		r.toneMapping = THREE.ACESFilmicToneMapping;
		r.toneMappingExposure = 1.05;
		r.shadowMap.enabled = true;
		r.shadowMap.type = THREE.PCFShadowMap;
		this.fixed = opt.fixed || null;
		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera( 36, 1, 1, 160 );
		this.shake = 0;
		this.grade = uniform( new THREE.Color( 1, 1, 1 ) );
		this.hurt = uniform( 0 );
		this.maxDpr = Math.min( window.devicePixelRatio || 1, this.coarse ? 1.75 : 1.6 );
		this.scale = 1; this.level = 0; this.auto = true; this.acc = 0; this.n = 0;

		this.sun = new THREE.DirectionalLight( 0xffffff, 2.6 );
		this.sun.castShadow = true;
		this.sun.shadow.mapSize.set( 1024, 1024 );
		const s = this.sun.shadow.camera;
		s.left = - 17; s.right = 17; s.top = 17; s.bottom = - 17; s.near = 1; s.far = 60;
		this.sun.shadow.bias = - 0.002; this.sun.shadow.normalBias = 0.04;
		this.hemi = new THREE.HemisphereLight( 0x8899ff, 0x332244, 1.6 );
		this.scene.add( this.sun, this.sun.target, this.hemi );
		window.addEventListener( 'resize', () => this.resize() );

	}

	async init() {

		await this.renderer.init();
		this.webgpu = this.renderer.backend.isWebGPUBackend === true;
		this.build();
		this.resize();

	}

	build() {

		if ( this.pipe ) this.pipe.dispose();
		const sp = pass( this.scene, this.camera );
		const c = sp.getTextureNode( 'output' );
		let out = c;
		if ( this.level < 2 ) {

			const b = bloom( c, 0.55, 0.5, 0.9 );
			b.setResolutionScale?.( 0.4 );
			out = c.add( b );

		}
		const d = length( screenUV.sub( 0.5 ).mul( vec3( 1.2, 1, 0 ).xy ) );
		const v = smoothstep( 0.3, 0.9, d );
		const col = out.rgb.mul( this.grade ).mul( float( 1 ).sub( v.mul( 0.7 ) ) ).add( vec3( 0.9, 0.02, 0.03 ).mul( v ).mul( this.hurt ) );
		this.pipe = new THREE.RenderPipeline( this.renderer );
		this.pipe.outputNode = vec4( col, 1 );

	}

	resize() {

		const w = this.fixed ? this.fixed[ 0 ] : innerWidth, h = this.fixed ? this.fixed[ 1 ] : innerHeight;
		this.renderer.setPixelRatio( this.fixed ? 1 : this.maxDpr * this.scale );
		this.renderer.setSize( w, h );
		this.camera.aspect = w / h;
		this.camera.fov = w / h < 1 ? 52 : 36;
		this.camera.updateProjectionMatrix();

	}

	setLevel( l ) { // 0 high, 1 lower resolution, 2 no bloom, 3 no shadows

		l = Math.max( 0, Math.min( 3, l ) );
		if ( l === this.level ) return;
		const old = this.level;
		this.level = l;
		this.scale = [ 1, 0.8, 0.7, 0.58 ][ l ];
		this.sun.castShadow = l < 3;
		if ( ( old < 2 ) !== ( l < 2 ) ) this.build();
		this.resize();

	}

	/** Average real frame time over ~1 s; drop a level when below ~50 fps. */
	monitor( ms ) {

		if ( ! this.auto || ms > 250 ) return;
		this.acc += ms; this.n ++;
		if ( this.n >= 70 ) {

			const avg = this.acc / this.n;
			this.acc = this.n = 0;
			if ( this.settle ) { this.settle = false; return; } // ignore the second right after a change
			if ( this.before && avg > this.before * 0.93 ) { this.setLevel( this.level - 1 ); this.auto = false; return; } // no gain: a capped display, not a slow GPU
			this.before = 0;
			if ( avg > 20.5 && this.level < 3 ) { this.before = avg; this.settle = true; this.setLevel( this.level + 1 ); }

		}

	}

	render( dt ) {

		const p = this.camera.position;
		let x = 0, y = 0;
		if ( this.shake > 0.004 ) {

			x = ( Math.random() - 0.5 ) * this.shake; y = ( Math.random() - 0.5 ) * this.shake;
			this.shake *= Math.exp( - dt * 9 );

		}
		p.x += x; p.y += y;
		this.pipe.render();
		p.x -= x; p.y -= y;

	}

}

/* ---------- shared cel-shaded materials ---------- */
const ramp = new THREE.DataTexture( new Uint8Array( [ 70, 95, 180, 255 ] ), 4, 1, THREE.RedFormat );
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const white = new THREE.Color( 1, 1, 1 );
export const objF = ( k, d = 0 ) => uniform( d ).onObjectUpdate( ( { object } ) => object.userData[ k ] ?? d );
export const objC = ( k ) => uniform( new THREE.Color() ).onObjectUpdate( ( { object } ) => object.userData[ k ] ?? white );

export const G = { // global uniforms
	time: uniform( 0 ), rim: uniform( new THREE.Color( 0x88aaff ) ), player: uniform( new THREE.Vector3() ), lamp: uniform( new THREE.Color( 0xffb070 ) ), ink: uniform( 1 ),
};

const aCol = attribute( 'color', 'vec3' ), aGlow = attribute( 'glow', 'float' );
const dis = objF( 'dissolve' );
const speck = sin( positionGeometry.x.mul( 31 ) ).mul( sin( positionGeometry.y.mul( 27 ).add( 1 ) ) ).mul( sin( positionGeometry.z.mul( 29 ).add( 2 ) ) ).mul( 0.5 ).add( 0.5 );
const alive = speck.greaterThan( dis ).select( 1, 0 );

export const charMat = new THREE.MeshToonNodeMaterial( { gradientMap: ramp } );
charMat.colorNode = aCol;
const fres = float( 1 ).sub( saturate( dot( normalView, positionViewDirection ) ) );
const rim = smoothstep( 0.58, 0.72, fres ).mul( saturate( normalWorld.y.mul( 0.6 ).add( 0.55 ) ) );
charMat.emissiveNode = aCol.mul( aGlow ).mul( 1.7 ).add( G.rim.mul( rim ).mul( 0.55 ) )
	.add( vec3( 1, 0.95, 0.9 ).mul( objF( 'flash' ) ) )
	.add( objC( 'tint' ).mul( objF( 'tintA' ) ) )
	.add( vec3( 1, 0.45, 0.12 ).mul( smoothstep( 0.12, 0, speck.sub( dis ) ).mul( dis.greaterThan( 0.01 ).select( 3, 0 ) ) ) );
charMat.opacityNode = alive;
charMat.alphaTest = 0.5;

function outline( w, cut ) {

	const m = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide } );
	m.positionNode = positionLocal.add( normalLocal.mul( G.ink.mul( w ) ) );
	m.colorNode = vec3( 0.012, 0.006, 0.02 );
	if ( cut ) { m.opacityNode = alive; m.alphaTest = 0.5; }
	return m;

}
export const charOut = outline( 0.02, true );
export const envOut = outline( 0.035, false );

/** warm pool of light around the player: much cheaper than a real point light */
const lampAt = () => smoothstep( 9, 0.5, length( positionWorld.xz.sub( G.player.xz ) ) );
export const envMat = new THREE.MeshToonNodeMaterial( { gradientMap: ramp } );
const deep = smoothstep( - 7, 0.2, positionWorld.y );
envMat.colorNode = aCol.mul( mix( float( 0.12 ), 1, deep ) ).mul( G.lamp.mul( lampAt() ).mul( 0.5 ).add( 1 ) );
envMat.emissiveNode = aCol.mul( aGlow ).mul( sin( G.time.mul( 3 ).add( positionWorld.x ) ).mul( 0.15 ).add( 1.5 ) ).add( G.rim.mul( rim ).mul( 0.16 ) );

export const floorTex = texture( new THREE.DataTexture( new Uint8Array( [ 255, 255, 255, 255 ] ), 1, 1 ), positionWorld.xz.div( 40 ).add( 0.5 ) );
export const floorMat = new THREE.MeshToonNodeMaterial( { gradientMap: ramp } );
floorMat.colorNode = floorTex.rgb.mul( G.lamp.mul( lampAt() ).mul( 0.75 ).add( 1 ) );
floorMat.emissiveNode = floorTex.rgb.mul( smoothstep( 0.5, 0.95, floorTex.r.sub( floorTex.b ).abs().add( floorTex.g.mul( 0.2 ) ) ) ).mul( 0.5 );

/* ---------- geometry builder: many painted parts -> one draw call ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
export class Builder {

	constructor( bones = { root: [ null, 0, 0, 0 ] } ) {

		this.bones = bones; this.names = Object.keys( bones ); this.rest = {}; this.idx = {};
		this.names.forEach( ( n, i ) => {

			const [ p, x, y, z ] = bones[ n ], w = p ? this.rest[ p ] : [ 0, 0, 0 ];
			this.rest[ n ] = [ w[ 0 ] + x, w[ 1 ] + y, w[ 2 ] + z ];
			this.idx[ n ] = i;

		} );
		this.P = []; this.N = []; this.C = []; this.L = []; this.I = []; this.W = [];

	}

	/** o: b bone, p/r/s transform, glow, c2 gradient colour (bottom), b2 + bw(x,y,z) blended second bone */
	add( geo, color, o = {} ) {

		const g = geo.index ? geo.toNonIndexed() : geo, b = o.b || this.names[ 0 ], rest = this.rest[ b ];
		const p = o.p || [ 0, 0, 0 ], r = o.r || [ 0, 0, 0 ], s = o.s ?? 1;
		_m.compose( _v.set( ...p ), _q.setFromEuler( _e.set( ...r ) ), Array.isArray( s ) ? _s.set( ...s ) : _s.set( s, s, s ) );
		const nm = new THREE.Matrix3().getNormalMatrix( _m );
		const pa = g.attributes.position, na = g.attributes.normal;
		_c.set( color );
		let lo = 0, hi = 1;
		if ( o.c2 !== undefined ) { _c2.set( o.c2 ); g.computeBoundingBox(); lo = g.boundingBox.min.y; hi = g.boundingBox.max.y; }
		const i1 = this.idx[ b ], i2 = o.b2 ? this.idx[ o.b2 ] : 0;
		for ( let i = 0; i < pa.count; i ++ ) {

			const ly = pa.getY( i );
			_v.fromBufferAttribute( pa, i ).applyMatrix4( _m );
			const x = _v.x + rest[ 0 ], y = _v.y + rest[ 1 ], z = _v.z + rest[ 2 ];
			this.P.push( x, y, z );
			_v.fromBufferAttribute( na, i ).applyMatrix3( nm ).normalize();
			this.N.push( _v.x, _v.y, _v.z );
			let R = _c.r, Gr = _c.g, B = _c.b;
			if ( o.c2 !== undefined ) { const k = ( ly - lo ) / ( hi - lo || 1 ); R = _c2.r + ( R - _c2.r ) * k; Gr = _c2.g + ( Gr - _c2.g ) * k; B = _c2.b + ( B - _c2.b ) * k; }
			this.C.push( R, Gr, B );
			this.L.push( o.glow || 0 );
			const w = o.b2 ? Math.max( 0, Math.min( 1, o.bw( x, y, z ) ) ) : 0;
			this.I.push( i1, i2, 0, 0 ); this.W.push( 1 - w, w, 0, 0 );

		}
		return this;

	}

	geometry( skinned ) {

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.P, 3 ) );
		g.setAttribute( 'normal', new THREE.Float32BufferAttribute( this.N, 3 ) );
		g.setAttribute( 'color', new THREE.Float32BufferAttribute( this.C, 3 ) );
		g.setAttribute( 'glow', new THREE.Float32BufferAttribute( this.L, 1 ) );
		if ( skinned ) {

			g.setAttribute( 'skinIndex', new THREE.Uint16BufferAttribute( this.I, 4 ) );
			g.setAttribute( 'skinWeight', new THREE.Float32BufferAttribute( this.W, 4 ) );

		}
		return mergeVertices( g, 1e-4 );

	}

	/** ink-outline hull: normals averaged over coincident points so hard edges stay closed */
	hull( g ) {

		const o = new THREE.BufferGeometry(), p = g.attributes.position, n = g.attributes.normal, map = new Map(), N = new Float32Array( p.count * 3 );
		const key = i => Math.round( p.getX( i ) * 1000 ) + '_' + Math.round( p.getY( i ) * 1000 ) + '_' + Math.round( p.getZ( i ) * 1000 );
		for ( let i = 0; i < p.count; i ++ ) {

			const k = key( i ); let v = map.get( k );
			if ( ! v ) map.set( k, v = new THREE.Vector3() );
			v.x += n.getX( i ); v.y += n.getY( i ); v.z += n.getZ( i );

		}
		for ( const v of map.values() ) v.normalize();
		for ( let i = 0; i < p.count; i ++ ) map.get( key( i ) ).toArray( N, i * 3 );
		o.setIndex( g.index );
		o.setAttribute( 'position', p );
		o.setAttribute( 'normal', new THREE.BufferAttribute( N, 3 ) );
		if ( g.attributes.skinIndex ) { o.setAttribute( 'skinIndex', g.attributes.skinIndex ); o.setAttribute( 'skinWeight', g.attributes.skinWeight ); }
		return o;

	}

	static( shadow = true ) {

		const g = this.geometry( false ), grp = new THREE.Group();
		const a = new THREE.Mesh( g, envMat ), b = new THREE.Mesh( this.hull( g ), envOut );
		a.castShadow = shadow; a.receiveShadow = true;
		grp.add( a, b );
		grp.userData.dispose = () => { a.geometry.dispose(); b.geometry.dispose(); };
		return grp;

	}

	proto() { const g = this.geometry( true ); return { bones: this.bones, names: this.names, g, h: this.hull( g ) }; }

}

/** Instance of a rigged prototype: one skinned mesh + one outline, sharing geometry. */
export class Rig {

	constructor( proto ) {

		this.group = new THREE.Group();
		this.b = {}; this.rest = {};
		const list = proto.names.map( n => {

			const [ p, x, y, z ] = proto.bones[ n ], bone = new THREE.Bone();
			bone.position.set( x, y, z );
			this.rest[ n ] = [ x, y, z ];
			( p ? this.b[ p ] : this.group ).add( bone );
			return this.b[ n ] = bone;

		} );
		this.group.updateMatrixWorld( true );
		const sk = new THREE.Skeleton( list ), id = new THREE.Matrix4();
		this.mesh = new THREE.SkinnedMesh( proto.g, charMat );
		this.out = new THREE.SkinnedMesh( proto.h, charOut );
		this.out.userData = this.u = this.mesh.userData = { flash: 0, dissolve: 0, tintA: 0, tint: new THREE.Color() };
		for ( const m of [ this.mesh, this.out ] ) { this.group.add( m ); m.bind( sk, id ); m.frustumCulled = false; }
		this.mesh.castShadow = true;

	}

}

/* ---------- geometry shorthands ---------- */
export const sph = ( r = 1, w = 14, h = 10 ) => new THREE.SphereGeometry( r, w, h );
export const half = ( r = 1, f = 0.5, w = 16, h = 8 ) => new THREE.SphereGeometry( r, w, h, 0, Math.PI * 2, 0, Math.PI * f );
export const box = ( x, y, z ) => new THREE.BoxGeometry( x, y, z );
export const cyl = ( a, b, h, n = 12, open = false ) => new THREE.CylinderGeometry( a, b, h, n, 1, open );
export const cone = ( r, h, n = 10 ) => new THREE.ConeGeometry( r, h, n );
export const tor = ( r, t, n = 18, a = Math.PI * 2 ) => new THREE.TorusGeometry( r, t, 7, n, a );
/** limb hanging from the origin along -y, tapering from a to b */
export const limb = ( a, b, len ) => { const p = [ [ 0, a ], [ a * 0.8, a * 0.55 ], [ a, 0 ], [ a * 0.98, - len * 0.35 ], [ b, - len ], [ b * 0.7, - len - b * 0.6 ], [ 0, - len - b * 0.85 ] ]; return new THREE.LatheGeometry( p.map( q => new THREE.Vector2( Math.max( 0, q[ 0 ] ), q[ 1 ] ) ).reverse(), 10 ); };
export const lathe = ( pts, n = 16 ) => new THREE.LatheGeometry( pts.map( p => new THREE.Vector2( p[ 0 ], p[ 1 ] ) ), n );
/** tapered curved tube: horns, hair locks, blades */
export function horn( pts, r0, r1 = 0.002, seg = 8, rad = 7, flat = 1 ) {

	const c = new THREE.CatmullRomCurve3( pts.map( p => new THREE.Vector3( ...p ) ) ), g = new THREE.TubeGeometry( c, seg, 1, rad ), a = g.attributes.position, v = new THREE.Vector3();
	for ( let i = 0; i <= seg; i ++ ) {

		c.getPointAt( i / seg, _v );
		const r = r0 + ( r1 - r0 ) * ( i / seg );
		for ( let j = 0; j <= rad; j ++ ) { const k = i * ( rad + 1 ) + j; v.fromBufferAttribute( a, k ).sub( _v ).multiplyScalar( r ); v.x *= flat; v.add( _v ); a.setXYZ( k, v.x, v.y, v.z ); }

	}
	g.computeVertexNormals();
	return g;

}
export function slab( pts, d, bevel = 0.01 ) {

	const s = new THREE.Shape( pts.map( p => new THREE.Vector2( ...p ) ) );
	const g = new THREE.ExtrudeGeometry( s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 } );
	g.translate( 0, 0, - d / 2 );
	return g;

}
export const damp = ( a, b, k, dt ) => a + ( b - a ) * ( 1 - Math.exp( - k * dt ) );
export const clamp = ( v, a, b ) => v < a ? a : v > b ? b : v;
export const angDiff = ( a, b ) => { let d = ( b - a ) % ( Math.PI * 2 ); if ( d > Math.PI ) d -= Math.PI * 2; if ( d < - Math.PI ) d += Math.PI * 2; return d; };
export const rnd = ( a = 1, b ) => b === undefined ? Math.random() * a : a + Math.random() * ( b - a );
export const pick = a => a[ Math.random() * a.length | 0 ];
