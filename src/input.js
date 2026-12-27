/* keyboard + mouse, touch (virtual stick) and gamepad merged into one state */
export class Input {

	constructor( ui ) {

		this.k = {}; this.mx = 0; this.my = 0; this.mode = matchMedia( '(pointer: coarse)' ).matches ? 'touch' : 'mouse'; this.q = {}; this.hold = {}; this.sx = this.sy = 0; this.stick = null; this.pad = {};
		const map = { Space: 'dash', KeyE: 'use', KeyQ: 'cast', KeyR: 'ult', KeyJ: 'attack', KeyK: 'special', Escape: 'pause', KeyP: 'pause' };
		addEventListener( 'keydown', e => { if ( e.repeat ) return; this.k[ e.code ] = 1; const a = map[ e.code ]; if ( a ) { this.press( a ); if ( e.code === 'Space' ) e.preventDefault(); } if ( ! e.code.startsWith( 'F' ) ) this.mode = 'mouse'; } );
		addEventListener( 'keyup', e => { this.k[ e.code ] = 0; const a = map[ e.code ]; if ( a ) this.hold[ a ] = 0; } );
		addEventListener( 'blur', () => { this.k = {}; this.hold = {}; } );
		addEventListener( 'pointermove', e => { if ( e.pointerType === 'mouse' ) { this.mx = e.clientX / innerWidth * 2 - 1; this.my = 1 - e.clientY / innerHeight * 2; } } );
		const cv = document.getElementById( 'game' );
		// While one mouse button is down the browser reports the others only as pointermove, so compare the whole button state on every event.
		this.btn = 0;
		const buttons = e => {

			if ( e.pointerType !== 'mouse' ) return;
			for ( const [ bit, a ] of [ [ 1, 'attack' ], [ 2, 'special' ] ] ) { const now = e.buttons & bit, was = this.btn & bit; if ( now && ! was && e.target === cv ) { this.mode = 'mouse'; this.press( a ); } else if ( ! now && was ) this.hold[ a ] = 0; }
			this.btn = e.buttons;

		};
		for ( const n of [ 'pointerdown', 'pointermove', 'pointerup', 'pointercancel' ] ) addEventListener( n, buttons );
		addEventListener( 'contextmenu', e => e.preventDefault() );
		// touch
		const zone = document.getElementById( 'stick' ), nub = document.getElementById( 'nub' ), base = document.getElementById( 'base' );
		const mv = e => { let x = e.clientX - this.stick.x, y = e.clientY - this.stick.y; const l = Math.hypot( x, y ), m = 52; if ( l > m ) { x *= m / l; y *= m / l; } this.sx = x / m; this.sy = y / m; nub.style.transform = `translate(${ x }px,${ y }px)`; };
		zone.addEventListener( 'pointerdown', e => { if ( e.pointerType === 'mouse' ) return; this.mode = 'touch'; zone.setPointerCapture( e.pointerId ); this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add( 'on' ); mv( e ); } );
		zone.addEventListener( 'pointermove', e => { if ( this.stick && e.pointerId === this.stick.id ) mv( e ); } );
		const end = e => { if ( this.stick && e.pointerId === this.stick.id ) { this.stick = null; this.sx = this.sy = 0; nub.style.transform = ''; base.classList.remove( 'on' ); base.style.left = base.style.top = ''; } };
		zone.addEventListener( 'pointerup', end ); zone.addEventListener( 'pointercancel', end );
		document.querySelectorAll( '[data-act]' ).forEach( b => { b.addEventListener( 'pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.press( b.dataset.act ); b.classList.add( 'dn' ); } ); const up = () => { this.hold[ b.dataset.act ] = 0; b.classList.remove( 'dn' ); }; b.addEventListener( 'pointerup', up ); b.addEventListener( 'pointercancel', up ); b.addEventListener( 'pointerleave', up ); } );

	}
	press( a ) { this.q[ a ] = 0.18; this.hold[ a ] = 1; }
	take( a ) { if ( this.q[ a ] > 0 ) { this.q[ a ] = 0; return true; } return false; }
	want( a ) { return this.q[ a ] > 0 || this.hold[ a ]; }
	flush() { this.q = {}; }
	poll( dt ) {

		for ( const a in this.q ) this.q[ a ] -= dt;
		const k = this.k; let x = ( k.KeyD || k.ArrowRight ? 1 : 0 ) - ( k.KeyA || k.ArrowLeft ? 1 : 0 ), y = ( k.KeyS || k.ArrowDown ? 1 : 0 ) - ( k.KeyW || k.ArrowUp ? 1 : 0 );
		if ( this.sx || this.sy ) { x = this.sx; y = this.sy; }
		this.ax = this.ay = 0;
		const g = navigator.getGamepads?.().find?.( p => p && p.connected );
		if ( g ) {

			const dz = v => Math.abs( v ) < 0.2 ? 0 : v; if ( dz( g.axes[ 0 ] ) || dz( g.axes[ 1 ] ) ) { x = dz( g.axes[ 0 ] ); y = dz( g.axes[ 1 ] ); this.mode = 'pad'; }
			this.ax = dz( g.axes[ 2 ] || 0 ); this.ay = dz( g.axes[ 3 ] || 0 );
			[ 'dash', 'use', 'attack', 'special', 'ult', 'cast', , , , 'pause' ].forEach( ( a, i ) => { if ( ! a ) return; const d = g.buttons[ i ]?.pressed; if ( d && ! this.pad[ a ] ) { this.press( a ); this.mode = 'pad'; } if ( ! d && this.pad[ a ] ) this.hold[ a ] = 0; this.pad[ a ] = d; } );

		}
		const l = Math.hypot( x, y ); if ( l > 1 ) { x /= l; y /= l; } this.x = x; this.y = y;

	}

}
