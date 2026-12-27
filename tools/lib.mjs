import { createRequire } from 'module';
import { createServer } from 'vite';
const { chromium } = createRequire( '/' )( 'playwright' );
export async function open( path, w = 1280, h = 720, opt = {} ) {
	const srv = await createServer( { server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error', ...( opt.cache ? { cacheDir: opt.cache } : {} ) } );
	await srv.listen();
	const url = `http://127.0.0.1:${ srv.httpServer.address().port }/`;
	const br = await chromium.launch( { args: [ ...( process.env.GPU ? [ '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan' ] : [] ), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required' ] } );
	const page = await br.newPage( { viewport: { width: w, height: h }, ...opt.page } );
	const logs = [];
	page.on( 'console', m => { if ( [ 'error', 'warning' ].includes( m.type() ) ) logs.push( m.text().slice( 0, 400 ) ); } );
	page.on( 'pageerror', e => logs.push( 'PAGEERROR ' + ( e.stack || e.message ).slice( 0, 600 ) ) );
	await page.goto( url + path );
	return { page, logs, url, close: async () => { await br.close(); await srv.close(); } };
}
