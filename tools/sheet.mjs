import { open } from './lib.mjs';
const out = process.argv[ 2 ];
const { page, logs, close } = await open( 'studio.html?webgl' );
try {
	await page.waitForFunction( 'window.ready', null, { timeout: 40000 } );
	const S = { bari: [ [ 'twin', 'glaive', 'bow' ], { dist: 4.6, y: 1 } ], run: [ [ 'twin', 'gangrim' ], { dist: 4.6, y: 1, speed: 6, yaw: 1.1 } ], mobs: [ [ 'dokkaebi', 'wraith', 'archer', 'yacha', 'brute' ], { dist: 7.2, y: 1.05, gap: 1.55 } ], boss: [ [ 'ox', 'yeomra' ], { dist: 6.4, y: 1.2, gap: 2.6 } ] };
	for ( const k in S ) { await page.evaluate( a => window.show( ...a ), S[ k ] ); await page.screenshot( { path: `${ out }/${ k }.png` } ); }
	for ( const n of [ 'twin', 'imugi', 'ox' ] ) { await page.evaluate( n => window.show( [ n ], { port: true } ), n ); await page.screenshot( { path: `${ out }/p_${ n }.png` } ); }
} catch ( e ) { console.log( e.message ); }
console.log( [ ...new Set( logs ) ].join( '\n' ) );
await close();
