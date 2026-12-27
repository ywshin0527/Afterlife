// drives the real game in a headless browser: node tools/play.mjs <outdir> <scenario>
import { open } from './lib.mjs';
const [ , , out, sc ] = process.argv, touch = sc === 'touch';
const { page, logs, close } = await open( process.env.GPU ? 'index.html' : 'index.html?webgl', touch ? 844 : 1280, touch ? 390 : 720, { cache: `/tmp/vite-play-${ sc }`, page: touch ? { hasTouch: true, isMobile: true } : {} } );
const wait = ms => page.waitForTimeout( ms ), ev = ( f, a ) => page.evaluate( f, a ), shot = async n => { await ev( () => new Promise( r => { const e = window.__game.eng; e.skip = false; let n = 0; const f = () => ++ n > 2 ? r() : requestAnimationFrame( f ); f(); } ) ); await page.screenshot( { path: `${ out }/${ sc }_${ n }.png` } ); await ev( () => { window.__game.eng.skip = true; } ); };
const T = setTimeout( () => { console.log( 'TIMEOUT', logs ); process.exit( 1 ); }, 55000 );
try {
	await page.waitForFunction( '!!document.querySelector("#title.on")||document.querySelector("#load p").textContent.includes("못했")', null, { timeout: 30000 } );
	if ( sc === 'title' ) { await wait( 1500 ); await shot( 'a' ); }
	await ev( () => { const g = window.__game; g.save.saw = 1; g.save.talk = 1; g.eng.auto = false; g.snd.load = () => {}; const r = g.eng.render.bind( g.eng ); g.eng.render = d => { if ( ! g.eng.skip ) r( d ); }; g.eng.skip = true; } );
	await page.click( '#start' ); await wait( 800 );
	await page.waitForFunction( '!window.__game.busy', null, { timeout: 20000 } );
	if ( sc === 'title' ) await shot( 'hub' );
	const bi = { r0: 0, r1: 1, r2: 2, ox: 0, imugi: 1, yeomra: 2, touch: 0, perf: 2 }[ sc ];
	if ( bi !== undefined ) {
		const boss = [ 'ox', 'imugi', 'yeomra' ].includes( sc );
		await ev( ( [ bi, boss, w ] ) => { const g = window.__game; g.save.weapon = w; g.resetPl(); g.god = true; g.run.bi = bi; g.run.n = bi * 5 + 1; g.run.ri = boss ? [ 3, 3, 2 ][ bi ] : 0; for ( const [ s, d ] of [ [ 'attack', 'thunder' ], [ 'special', 'fire' ], [ 'dash', 'ice' ], [ 'cast', 'water' ] ] ) g.run.slot[ s ] = { god: d, slot: s, r: 1, m: 1.4, lv: 1 }; g.hudBoons(); g.enter( 'thunder' ); }, [ bi, boss, { r1: 'glaive', r2: 'bow', imugi: 'bow', yeomra: 'glaive' }[ sc ] || 'twin' ] );
		if ( boss ) { await page.waitForSelector( '#talk.on', { timeout: 20000 } ); await wait( 900 ); await shot( 'talk' ); await page.click( '#skipTalk' ); }
		await page.waitForFunction( '!window.__game.busy', null, { timeout: 25000 } );
		await ev( () => { const g = window.__game; g.bot = setInterval( () => { if ( g.busy ) return; const e = g.nearest(); const i = g.inp; i.hold = {}; if ( ! e ) return; const d = Math.hypot( e.x - g.pl.x, e.z - g.pl.z ); i.mode = 'touch'; i.sx = d > 2.2 ? ( e.x - g.pl.x ) / d : 0; i.sy = d > 2.2 ? ( e.z - g.pl.z ) / d : 0; i.press( Math.random() < 0.7 ? 'attack' : Math.random() < 0.5 ? 'special' : Math.random() < 0.5 ? 'dash' : 'cast' ); if ( g.pl.gauge >= 100 ) i.press( 'ult' ); }, 120 ); } );
		for ( let i = 0; i < 3; i ++ ) { await wait( boss ? 2500 : 1500 ); await shot( i ); }
		if ( boss ) await ev( () => { window.__game.boss && ( window.__game.boss.hp = 30 ); } );
		await ev( () => { window.__game.boost = setInterval( () => { const g = window.__game; for ( const e of g.es ) if ( ! e.T.boss ) e.hp = Math.min( e.hp, 20 ), e.arm = Math.min( e.arm, 5 ); }, 200 ); } );
		await wait( 7000 ); await shot( 'end' );
		if ( sc === 'yeomra' ) { await page.click( '#skipTalk' ); await page.waitForSelector( '#movie.on' ); await wait( 1500 ); await shot( 'movie' ); await page.click( '#skip' ); await page.waitForSelector( '#end.on', { timeout: 14000 } ); await shot( 'win' ); await page.click( '#again' ); await wait( 1500 ); }
		else { await page.waitForFunction( 'window.__game.items.length > 0', null, { timeout: 25000 } ); await ev( () => { const g = window.__game; clearInterval( g.bot ); g.inp.hold = {}; g.inp.sx = g.inp.sy = 0; g.pl.x = 0; g.pl.z = 2; g.inp.press( 'use' ); } ); await wait( 500 ); await shot( 'boon' ); await page.click( '.card' ); await wait( 500 ); await ev( () => { const g = window.__game, d = g.w.room.doors[ 0 ]; g.pl.x = d.x; g.pl.z = d.z + 0.6; } ); await wait( 200 ); await shot( 'door' ); await ev( () => window.__game.inp.press( 'use' ) ); await wait( 1500 ); }
	}
	console.log( sc, JSON.stringify( await ev( () => { const g = window.__game; return { gpu: g.eng.webgpu, mode: g.mode, kind: g.kind, n: g.run?.n, es: g.es.length, items: g.items.map( i => i.html.replace( /<[^>]+>/g, ' ' ) ), kills: g.run?.kills, hp: g.pl.hp, end: document.querySelector( '#end' ).className, busy: g.busy, calls: g.eng.renderer.info.render.drawCalls, tris: g.eng.renderer.info.render.triangles, t: g.time.toFixed( 1 ) }; } ) ) );
} catch ( e ) { console.log( sc, 'ERR', e.message.slice( 0, 300 ) ); await shot( 'err' ); }
console.log( [ ...new Set( logs ) ].filter( l => ! l.includes( 'GPU stall' ) ).slice( 0, 8 ).join( '\n' ) );
clearTimeout( T ); await close(); process.exit( 0 );
