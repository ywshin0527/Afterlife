// development-only page: character sheets and dialogue portraits
import '@fontsource/song-myung/400.css';
import '@fontsource/gowun-batang/400.css';
import { Engine, G, THREE } from './core.js';
import { makeRig, animate, SEG, SEGL } from './chars.js';

const q = new URLSearchParams( location.search ), [ w, h ] = ( q.get( 'size' ) || '1280x720' ).split( 'x' ).map( Number );
const eng = new Engine( document.getElementById( 'c' ), { fixed: [ w, h ] } );
await eng.init();
eng.scene.background = new THREE.Color( 0x1a1426 );
eng.sun.position.set( 4, 8, 7 );
const rigs = [];
const PORT = { // bg, rim, camera distance, look height, yaw, act
	twin: [ 0x3a1024, 0xffb060, 1.55, 1.52, 0.42, null ], gangrim: [ 0x0e1a30, 0x70b8ff, 1.75, 1.72, - 0.4, null ], ox: [ 0x401408, 0xff7030, 2.5, 1.74, - 0.42, 'offer' ],
	yeomra: [ 0x34060e, 0xffb040, 2.3, 2.15, - 0.38, null ], imugi: [ 0x062c34, 0x50ffe8, 5.2, 1.7, 0.75, null ],
};
export function poseImugi( r, f ) { for ( let i = 0; i < SEG; i ++ ) { const [ x, y, z, yaw, pitch ] = f( i ); const b = r.b[ 's' + i ]; b.position.set( x, y, z ); b.rotation.set( pitch || 0, yaw || 0, 0, 'YXZ' ); } }
window.show = async ( names, { dist = 6, y = 1.1, yaw = 0.5, act = null, t = 1, cam = 0.12, gap = 1.7, port = false, speed = 0 } = {} ) => {

	for ( const r of rigs.splice( 0 ) ) eng.scene.remove( r.group );
	if ( port ) { const p = PORT[ names[ 0 ] ]; eng.scene.background.set( p[ 0 ] ); G.rim.value.set( p[ 1 ] ); [ dist, y, yaw, act ] = p.slice( 2 ); act ??= null; cam = 0.03; }
	G.ink.value = port ? 0.28 : 1;
	names.forEach( ( n, i ) => {

		const r = makeRig( n ); rigs.push( r ); r.phase = 0.9;
		r.group.position.x = ( i - ( names.length - 1 ) / 2 ) * gap; r.group.rotation.y = yaw;
		eng.scene.add( r.group );
		if ( n === 'imugi' ) poseImugi( r, i => [ Math.sin( i * 0.5 ) * i * 0.12, 1.6 - Math.min( i, 4 ) * 0.25 + 0, - i * SEGL * 0.85, 0, 0 ] );
		else for ( let k = 0; k < 40; k ++ ) animate( r, { run: speed ? 1 : 0, speed: k < 30 ? speed : 0.001, act, t }, 0.03, 1 );

	} );
	eng.camera.fov = 30; eng.camera.updateProjectionMatrix();
	eng.camera.position.set( 0, y + dist * cam, dist ); eng.camera.lookAt( 0, y, 0 );
	for ( let i = 0; i < 2; i ++ ) { eng.render( 0 ); await new Promise( r => requestAnimationFrame( r ) ); }

};
const { Cinema, score, toWav } = await import( './cinema.js' ), { renderTrack } = await import( './audio.js' );
let cine;
window.film = { score, music: async k => toWav( await renderTrack( k ) ), begin: async id => { await Promise.all( [ document.fonts.load( '60px "Song Myung"', '황천역행黃泉逆行' ), document.fonts.load( '30px "Gowun Batang"', '바리' ), document.fonts.ready ] ); cine ??= new Cinema( eng ); return cine.begin( id ); }, cap: async () => { await document.fonts.load( '30px "Gowun Batang"', cine.cap.textContent ); await document.fonts.load( '60px "Song Myung"', cine.cap.textContent ); }, skip: n => { const r = eng.render; eng.render = () => {}; for ( let i = 0; i < n; i ++ ) cine.frame( 1 / 24 ); eng.render = r; }, frame: () => new Promise( r => requestAnimationFrame( () => { cine.frame( 1 / 24 ); r(); } ) ) };
window.ready = true;
