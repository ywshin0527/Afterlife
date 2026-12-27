import { GODS, RAR, META, WHO, WEAPONS } from './data.js';
const $ = i => document.getElementById( i );
export class UI {

	constructor() {

		this.nums = Array.from( { length: 28 }, () => { const d = document.createElement( 'i' ); $( 'nums' ).append( d ); return { d, t: 0 }; } ); this.ni = 0; this.cache = {};
		this.lab = Array.from( { length: 5 }, () => { const d = document.createElement( 'div' ); d.className = 'lab'; $( 'labels' ).append( d ); return d; } );

	}
	set( id, v ) { if ( this.cache[ id ] === v ) return; this.cache[ id ] = v; $( id ).textContent = v; }
	style( id, p, v ) { const k = id + p; if ( this.cache[ k ] === v ) return; this.cache[ k ] = v; $( id ).style[ p ] = v; }
	show( id, on = true ) { $( id ).classList.toggle( 'on', on ); }
	num( sx, sy, txt, cls ) { const n = this.nums[ this.ni = ( this.ni + 1 ) % this.nums.length ].d; n.className = ''; n.textContent = txt; n.style.left = sx + 'px'; n.style.top = sy + 'px'; n.getAnimations().forEach( a => a.cancel() ); n.className = 'go ' + ( cls || '' ); n.animate( [ { transform: 'translate(-50%,-50%) scale(1.7)', opacity: 1 }, { transform: 'translate(-50%,-90%) scale(1)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-190%) scale(.85)', opacity: 0 } ], { duration: 720, fill: 'forwards' } ); }
	label( i, sx, sy, html ) { const d = this.lab[ i ]; if ( html === null ) { if ( d.style.display !== 'none' ) d.style.display = 'none'; return; } d.style.display = 'block'; if ( d._h !== html ) { d._h = html; d.innerHTML = html; } d.style.transform = `translate(${ sx | 0 }px,${ sy | 0 }px) translate(-50%,-100%)`; }
	banner( t, s = '', ms = 2300 ) { const b = $( 'banner' ); b.innerHTML = `<b>${ t }</b><span>${ s }</span>`; b.classList.remove( 'on' ); void b.offsetWidth; b.classList.add( 'on' ); clearTimeout( this.bt ); this.bt = setTimeout( () => b.classList.remove( 'on' ), ms ); }
	toast( t ) { const b = $( 'toast' ); b.innerHTML = t; b.classList.remove( 'on' ); void b.offsetWidth; b.classList.add( 'on' ); clearTimeout( this.tt ); this.tt = setTimeout( () => b.classList.remove( 'on' ), 2200 ); }
	/** dialogue: resolves when finished; click, E, space or attack advances */
	talk( lines ) {

		return new Promise( done => {

			const box = $( 'talk' ); let i = - 1, full = '', n = 0, tm; box.classList.add( 'on' );
			const next = () => { if ( n < full.length ) { n = full.length; $( 'line' ).textContent = full; return; } i ++; if ( i >= lines.length ) { clearInterval( tm ); box.classList.remove( 'on' ); this.adv = null; done(); return; } const [ w, t ] = lines[ i ]; full = t; n = 0; $( 'who' ).textContent = WHO[ w ][ 0 ]; box.classList.toggle( 'left', w === 'bari' ); const im = $( 'port' ); im.src = `portraits/${ WHO[ w ][ 1 ] }.webp`; im.getAnimations().forEach( a => a.cancel() ); im.animate( [ { opacity: 0, translate: ( w === 'bari' ? - 40 : 40 ) + 'px 0' }, { opacity: 1, translate: '0 0' } ], { duration: 260, easing: 'ease-out' } ); };
			tm = setInterval( () => { if ( n < full.length ) { n ++; $( 'line' ).textContent = full.slice( 0, n ); } }, 26 );
			this.adv = next; box.onclick = next; $( 'skipTalk' ).onclick = e => { e.stopPropagation(); n = full.length; i = lines.length; next(); }; next();

		} );

	}
	/** card picker; cards: { name, desc, tag, color, glyph, sub, off } */
	pickCard( title, sub, cards, { god, cancel } = {} ) {

		return new Promise( done => {

			const p = $( 'pick' ), g = god && GODS[ god ]; p.style.setProperty( '--c', g ? g.color : '#f0bc50' );
			p.innerHTML = `<div class="ph">${ g ? `<div class="seal">${ g.glyph }</div>` : '' }<div><h2>${ title }</h2><p>${ sub }</p></div></div><div class="cards"></div>${ cancel ? `<button class="btn" id="pcancel">${ cancel }</button>` : '' }`;
			const row = p.querySelector( '.cards' ), fin = i => { removeEventListener( 'keydown', key ); p.classList.remove( 'on' ); done( i ); };
			cards.forEach( ( c, i ) => { const b = document.createElement( 'button' ); b.className = 'card'; b.disabled = !! c.off; b.style.setProperty( '--r', c.color || '#f0bc50' ); b.innerHTML = `<span class="gl">${ c.glyph || '◆' }</span><span class="ct"><small>${ c.tag || '' }</small><b>${ c.name }</b><em>${ c.desc }</em></span><kbd>${ c.sub ?? i + 1 }</kbd>`; b.onclick = () => fin( i ); row.append( b ); } );
			const key = e => { const i = + e.key - 1; if ( cards[ i ] && ! cards[ i ].off ) fin( i ); if ( cancel && e.key === 'Escape' ) { e.stopImmediatePropagation(); fin( - 1 ); } }; addEventListener( 'keydown', key ); if ( cancel ) $( 'pcancel' ).onclick = () => fin( - 1 );
			setTimeout( () => p.classList.add( 'on' ), 30 );

		} );

	}
	boonCard( b ) { return { name: b.name, desc: b.desc, tag: `${ RAR[ b.r ].n } · ${ b.tag }`, color: RAR[ b.r ].c, glyph: GODS[ b.god ].glyph }; }
	async meta( save, store ) { for ( ;; ) { const i = await this.pickCard( '명경(明鏡)', `저승의 거울이 넋을 비춘다 — 가진 넋 <b>${ save.soul }</b>`, META.map( m => { const l = save.meta[ m.id ] || 0, mx = l >= m.max; return { name: `${ m.n } <small>${ l }/${ m.max }</small>`, desc: m.d( mx ? l : l + 1 ), tag: mx ? '최대' : '다음 단계', glyph: '鏡', color: '#9fd8ff', sub: mx ? '✓' : m.c[ l ] + ' 넋', off: mx || save.soul < m.c[ l ] }; } ), { cancel: '닫기' } ); if ( i < 0 ) return; const m = META[ i ], l = save.meta[ m.id ] || 0; save.soul -= m.c[ l ]; save.meta[ m.id ] = l + 1; store(); } }
	fade( on ) { $( 'fade' ).classList.toggle( 'on', on ); return new Promise( r => setTimeout( r, on ? 330 : 60 ) ); }

}
