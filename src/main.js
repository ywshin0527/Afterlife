import './fonts.css';
import './style.css';
import { Engine } from './core.js';
import { Game } from './game.js';
import { DIFF } from './data.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Sound } from './audio.js';

const $ = i => document.getElementById( i ), ui = new UI(), eng = new Engine( $( 'game' ) ), snd = new Sound();
let paused = false, running = false;

/** full-screen story video; always resolves, even when the browser cannot decode it */
function movie( src ) {

	return new Promise( done => {

		const v = $( 'video' ), box = $( 'movie' ); let over = false;
		const end = () => { if ( over ) return; over = true; clearTimeout( guard ); v.pause(); v.removeAttribute( 'src' ); v.load(); box.classList.remove( 'on' ); removeEventListener( 'keydown', key ); done(); };
		const key = e => { if ( [ 'Enter', 'Escape', 'Space' ].includes( e.code ) ) { e.preventDefault(); end(); } };
		const guard = setTimeout( () => { if ( v.readyState < 2 ) end(); }, 12000 );
		box.classList.add( 'on' ); v.muted = snd.muted; v.onended = end; v.onerror = end; $( 'skip' ).onclick = end; addEventListener( 'keydown', key );
		v.src = src; v.play().catch( () => { v.muted = true; v.play().catch( end ); } );

	} );

}
function pause( on ) { if ( ! running || on && $( 'pick' ).classList.contains( 'on' ) ) return; paused = on; ui.show( 'pause', on ); last = performance.now(); }
const mute = () => { snd.mute( ! snd.muted ); $( 'mute' ).textContent = snd.muted ? '♪ 꺼짐' : '♪ 켜짐'; $( 'mute2' ).textContent = '소리 ' + ( snd.muted ? '꺼짐' : '켜짐' ); };

let last = 0, game;
function loop( now ) {

	const ms = now - last; last = now; const dt = Math.min( 0.1, ms / 1000 );
	game.inp.poll( dt );
	if ( game.inp.take( 'pause' ) ) pause( ! paused );
	if ( ui.adv && ( game.inp.take( 'use' ) || game.inp.take( 'attack' ) || game.inp.take( 'dash' ) ) ) { const f = ui.adv; f(); }
	if ( paused || $( 'movie' ).classList.contains( 'on' ) ) return;
	game.update( dt ); eng.render( dt );
	if ( running && snd.ready && ! game.trans && ! game.busy ) eng.monitor( ms );

}

try {

	const bar = k => { $( 'load' ).style.setProperty( '--k', k ); };
	await eng.init();
	// a lost WebGPU device cannot be revived: reopen once on the WebGL 2 backend
	let leaving = false; addEventListener( 'pagehide', () => { leaving = true; } );
	if ( eng.webgpu ) eng.renderer.backend.device.lost.then( () => { if ( leaving ) return; try { sessionStorage.setItem( 'webgl', '1' ); location.reload(); } catch { const u = new URL( location.href ); u.searchParams.set( 'webgl', '' ); location.replace( u ); } } );
	for ( const n of [ 'twin', 'gangrim', 'ox', 'imugi', 'yeomra' ] ) new Image().src = `portraits/${ n }.webp`;
	await Promise.race( [ Promise.all( [ document.fonts.load( '40px "Song Myung"', '황천역행乾兌離震巽坎艮坤' ), document.fonts.load( '20px "Gowun Batang"', '바리저승' ) ] ), new Promise( r => setTimeout( r, 5000 ) ) ] );
	game = new Game( eng, ui, new Input( ui ), snd ); window.__game = game; await game.prewarm( bar );
	game.resetPl(); game.mode = 'title'; game.w.build( eng, 3, { hx: 10, hz: 7.5, cut: 3.5, doors: 1 } ); game.pl.yaw = - 0.35;
	game.onEnd = async ( win, R ) => {

		if ( win ) await movie( 'video/ending.mp4' );
		$( 'endT' ).textContent = win ? '이승에 닿다' : '황천에 잠기다'; $( 'endS' ).textContent = win ? '바리는 산 자와 죽은 자의 길을 잇는 신이 되었다' : '삼도천이 그대를 다시 나루로 실어 나른다';
		$( 'endL' ).innerHTML = `<li>지나온 방 <b>${ R.n }</b></li><li>쓰러뜨린 적 <b>${ R.kills }</b></li><li>걸린 시간 <b>${ Math.floor( R.t / 60 ) }:${ String( Math.floor( R.t % 60 ) ).padStart( 2, '0' ) }</b></li><li>얻은 넋 <b>${ R.soul }</b></li>${ ! win && game.mercy() ? `<li>저승이 익숙해졌다 · 받는 피해 <b>-${ Math.round( game.mercy() * 100 ) }%</b></li>` : '' }`; ui.show( 'end' );

	};
	$( 'again' ).onclick = () => { ui.show( 'end', false ); game.hub(); };
	$( 'backend' ).textContent = eng.webgpu ? 'WebGPU' : 'WebGL 2';
	$( 'load' ).classList.add( 'done' ); ui.show( 'title' );
	const begin = async first => { ui.show( 'title', false ); $( 'mute' ).hidden = false; snd.init(); snd.load(); if ( first ) await movie( 'video/intro.mp4' ); running = true; last = performance.now(); game.save.saw = 1; game.store(); await game.hub(); if ( ! game.save.talk ) game.talkHub(); };
	$( 'start' ).onclick = () => begin( ! game.save.saw ); $( 'story' ).onclick = () => begin( true ); $( 'story' ).hidden = ! game.save.saw;
	const label = () => { $( 'diff' ).textContent = $( 'diff2' ).textContent = '난이도 ' + game.diff.n; };
	$( 'diff' ).onclick = $( 'diff2' ).onclick = () => { const o = Object.keys( DIFF ); game.save.diff = o[ ( o.indexOf( game.save.diff || 'normal' ) + 1 ) % o.length ]; game.store(); label(); if ( game.mode !== 'run' ) game.run.lives = ( game.save.meta.life || 0 ) + game.diff.lives; }; label();
	$( 'mute' ).onclick = $( 'mute2' ).onclick = mute; $( 'resume' ).onclick = () => pause( false ); $( 'pbtn' ).onclick = () => pause( true );
	$( 'quit' ).onclick = () => { pause( false ); if ( game.mode === 'run' && ! game.busy ) { game.save.soul += game.run.soul; game.store(); game.hub(); } };
	$( 'qual' ).onclick = () => { const o = [ '자동', '높음', '중간', '낮음' ], i = ( o.indexOf( $( 'qual' ).dataset.v || '자동' ) + 1 ) % 4; $( 'qual' ).dataset.v = o[ i ]; $( 'qual' ).textContent = '화질 ' + o[ i ]; eng.auto = i === 0; eng.setLevel( [ 0, 0, 1, 3 ][ i ] ); };
	document.addEventListener( 'visibilitychange', () => { if ( document.hidden ) { pause( true ); snd.ctx?.suspend(); } else snd.ctx?.resume(); } );
	document.body.classList.toggle( 'touch', eng.coarse );
	last = performance.now(); eng.renderer.setAnimationLoop( loop );

} catch ( e ) { console.error( e ); $( 'load' ).innerHTML = '<p>3D 화면을 시작하지 못했습니다.<br>최신 Chrome, Edge, Safari에서 열거나 브라우저의 하드웨어 가속을 켜 주세요.</p>'; }
