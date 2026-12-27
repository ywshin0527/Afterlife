// node tools/film.mjs still <outdir> <shot,...>   one mid-shot still each
// node tools/film.mjs render <outdir> <shot,...>  full shots as <shot>.mp4
// node tools/film.mjs score <outdir> <film,...> | music <outdir> hub,river,fire,court,boss | portraits <outdir>
import { open } from './lib.mjs';
import { spawn } from 'child_process';
import { writeFileSync } from 'fs';
const [ , , mode, out, list = '' ] = process.argv, port = mode === 'portraits';
const { page, logs, close } = await open( 'studio.html?webgl&size=' + ( port ? '720x900' : '1280x720' ), port ? 720 : 1280, port ? 900 : 720 );
await page.waitForFunction( 'window.ready', null, { timeout: 40000 } );
if ( port ) for ( const n of [ 'twin', 'gangrim', 'ox', 'imugi', 'yeomra' ] ) { await page.evaluate( n => window.show( [ n ], { port: true } ), n ); await page.screenshot( { path: `${ out }/${ n }.png` } ); }
else if ( mode === 'score' || mode === 'music' ) for ( const f of list.split( ',' ) ) writeFileSync( `${ out }/${ f }.wav`, Buffer.from( await page.evaluate( ( [ m, f ] ) => window.film[ m ]( f ), [ mode, f ] ), 'base64' ) );
else for ( const s of list.split( ',' ) ) {
	await page.reload(); await page.waitForFunction( 'window.ready', null, { timeout: 40000 } );
	const T = await page.evaluate( s => window.film.begin( s ), s ), N = Math.round( T * 24 ); await page.evaluate( () => window.film.cap() );
	if ( mode === 'still' ) { await page.evaluate( n => window.film.skip( n ), Math.round( N * 0.55 ) ); await page.evaluate( () => window.film.frame() ); await page.screenshot( { path: `${ out }/f_${ s }.png` } ); continue; }
	const ff = spawn( 'ffmpeg', [ '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '24', '-i', '-', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-g', '48', '-threads', '1', `${ out }/${ s }.mp4` ], { stdio: [ 'pipe', 'inherit', 'inherit' ] } );
	for ( let i = 0; i < N; i ++ ) { await page.evaluate( () => window.film.frame() ); ff.stdin.write( await page.screenshot( { type: 'jpeg', quality: 96 } ) ); }
	ff.stdin.end(); await new Promise( r => ff.on( 'close', r ) ); console.log( s, N );
}
const L = [ ...new Set( logs ) ].filter( l => ! l.includes( 'GPU stall' ) ); if ( L.length ) console.log( L.join( '\n' ) );
await close(); process.exit( 0 );
