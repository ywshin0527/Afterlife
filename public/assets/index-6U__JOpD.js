// Stand-in for a script of an earlier deployment: a browser holding that old page lands here, fetches the current page and reloads.
let last = 0; try { last = + sessionStorage.getItem( 'fresh' ); sessionStorage.setItem( 'fresh', Date.now() ); } catch { last = Date.now(); }
if ( Date.now() - last > 20000 ) fetch( location.href, { cache: 'reload' } ).catch( () => {} ).then( () => location.reload() );
