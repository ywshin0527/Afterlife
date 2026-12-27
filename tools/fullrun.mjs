// node tools/fullrun.mjs twin|glaive|bow [easy|normal|hard]   with a difficulty the bot can die: it mashes buttons and never dodges on purpose
// whole runs at accelerated time with rendering off: reports any room that does not clear
import { open } from './lib.mjs';
const w = process.argv[ 2 ], diff = process.argv[ 3 ] || ''; setTimeout( () => { console.log( w, 'timeout' ); process.exit( 1 ); }, 56000 );
const { page, logs, close } = await open( 'index.html?webgl', 640, 360, { cache: '/tmp/vite-run-' + w + diff } ); await page.waitForSelector( '#title.on', { timeout: 30000 } );
console.log( w, diff, JSON.stringify( await page.evaluate( async ( [ w, diff ] ) => {
	const g = window.__game, out = [], sl = ms => new Promise( r => setTimeout( r, ms ) ); g.eng.render = () => {}; g.eng.auto = false; g.snd.init = async () => {}; g.save.saw = 1; g.save.talk = 1; g.save.weapon = w; document.querySelector( '#start' ).click(); await sl( 1200 ); g.god = ! diff; if ( diff ) { g.save.diff = diff; g.resetPl(); } g.eng.renderer.setAnimationLoop( null ); const st = window.setTimeout; window.setTimeout = ( f, t, ...a ) => st( f, ( t || 0 ) / 12, ...a );
	const T0 = performance.now(); g.enter( 'thunder' ); let n = 0, t0 = 0, sim = 0, dmg = 0;
	while ( performance.now() - T0 < 42000 && ! document.querySelector( '#end.on' ) ) {
		for ( let k = 0; k < 40; k ++ ) { const i = g.inp, e = g.nearest(), p = g.pl; i.hold = {}; i.mode = 'touch'; sim += 1 / 60; if ( ! diff && p.hp < 50 ) { dmg += p.max - p.hp; p.hp = p.max; }
			if ( ! g.busy ) { let tx, tz, stop = 0.3; if ( e ) { tx = e.x; tz = e.z; stop = w === 'bow' ? 6 : 2; } else { const t = g.items.find( q => ! q.door && ! q.stay ) || g.items.find( q => q.door ); if ( t ) { tx = t.x; tz = t.z; if ( g.near === t ) i.press( 'use' ); } } if ( tx !== undefined ) { const dx = tx - p.x, dz = tz - p.z, d = Math.hypot( dx, dz ); i.sx = d > stop ? dx / d : 0; i.sy = d > stop ? dz / d : 0; if ( e && k % 6 === 0 ) i.press( [ 'attack', 'attack', 'attack', 'special', 'cast', 'dash' ][ Math.random() * 6 | 0 ] ); if ( p.gauge >= 100 ) i.press( 'ult' ); } }
			if ( ! e && Math.hypot( p.vx, p.vz ) > 1 && window.lx !== undefined && Math.hypot( p.x - window.lx, p.z - window.lz ) < 0.03 ) window.side = 40; window.lx = p.x; window.lz = p.z; if ( window.side > 0 ) { window.side --; const a = i.sx; i.sx = i.sy; i.sy = - a; } i.poll( 1 / 60 ); g.update( 1 / 60 ); }
		if ( document.querySelector( '#talk.on' ) ) document.querySelector( '#skipTalk' ).click(); if ( document.querySelector( '#movie.on' ) ) document.querySelector( '#skip' ).click(); const c = document.querySelector( '#pick.on .card' ); if ( c ) c.click();
		if ( g.run.n !== n ) { out.push( n + ':' + ( sim - t0 ).toFixed( 0 ) + 's' ); n = g.run.n; t0 = sim; } await new Promise( r => st( r, 0 ) );
	}
	return { rooms: out.join( ' ' ), at: g.run.n, bi: g.run.bi, kind: g.kind, busy: g.busy, pos: [ g.pl.x, g.pl.z ], items: g.items.map( t => [ t.html, t.x, t.z ] ), es: g.es.map( e => [ e.type, e.hp | 0, e.x.toFixed( 1 ), e.z.toFixed( 1 ), e.dying, e.born ] ), dmgTaken: dmg | 0, end: document.querySelector( '#endT' ).textContent, slots: Object.values( g.run.slot ).map( s => s.name ) };
}, [ w, diff ] ) ), logs.filter( l => ! l.includes( 'GPU stall' ) ).slice( 0, 4 ) ); await close(); process.exit( 0 );
