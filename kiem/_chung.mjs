// Phần dùng chung cho các bài thử: mở Chrome thật (có GPU) bằng puppeteer-core, tự bật máy chủ vite tạm nếu cần.
//
// Vì sao Chrome thật, không headless: đo khung hình/giây cần GPU thật; khung xem nhúng trong các app (hay khi tab bị ẩn)
// bị trình duyệt hãm requestAnimationFrame nên số đo sai hẳn.
//
// Tham số đầu tiên của mọi bài thử (tuỳ chọn):
//   (bỏ trống)                    tự bật máy chủ vite cho thư mục kho này
//   http://localhost:5173/        dùng trang đang chạy sẵn (npm run dev / npm run preview / link GitHub Pages)
//   /duong/dan/thu/muc            tự bật máy chủ vite cho thư mục mã đó
//   dist                          thử bản đóng gói (npm run build), đúng bản sẽ đưa lên web
// Đường dẫn Chrome: biến môi trường CHROME, không có thì dò chỗ cài thường gặp.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

export const GOC = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
export const KET_QUA = join( GOC, 'kiem', 'ket_qua' );
mkdirSync( KET_QUA, { recursive: true } );
export const ngu = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

export function timChrome() {
	const ds = [ process.env.CHROME,
		'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
		'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
		'/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser' ];
	const p = ds.find( ( x ) => x && existsSync( x ) );
	if ( ! p ) throw new Error( 'Không thấy Chrome. Đặt biến CHROME=đường/dẫn/tới/chrome rồi chạy lại.' );
	return p;
}

/** -> { url, dong() } */
export async function moTrang( thamSo = process.argv[ 2 ] ) {
	if ( thamSo && /^https?:/.test( thamSo ) ) return { url: thamSo.endsWith( '/' ) ? thamSo : thamSo + '/', dong: async () => {} };
	const root = thamSo ? resolve( thamSo ) : GOC;
	if ( ! existsSync( join( root, 'index.html' ) ) || ! statSync( root ).isDirectory() ) throw new Error( 'Không phải thư mục trang: ' + root );
	if ( existsSync( join( root, 'du_lieu.json' ) ) ) {                   // bản đóng gói: phục vụ nguyên tệp như máy chủ web thật
		const { preview } = await import( 'vite' );
		const sv = await preview( { root, configFile: false, logLevel: 'error', build: { outDir: root }, preview: { port: 5198, strictPort: false, host: '127.0.0.1' } } );
		return { url: sv.resolvedUrls.local[ 0 ], dong: () => new Promise( ( r ) => sv.httpServer.close( r ) ) };
	}
	if ( ! existsSync( join( root, 'public', 'du_lieu.json' ) ) ) throw new Error( 'Chưa có public/du_lieu.json: chạy blender/xuat_web.py trước.' );
	const { createServer } = await import( 'vite' );
	const sv = await createServer( { root, logLevel: 'error', server: { port: 5199, strictPort: false, host: '127.0.0.1' } } );
	await sv.listen();
	return { url: sv.resolvedUrls.local[ 0 ], dong: () => sv.close() };
}

/** Mở Chrome thật. dienThoai: giả lập iPhone (màn 390×844, cảm ứng, user agent iPhone). */
export async function moChrome( { w = 1440, h = 900, dpr = 2, dienThoai = false } = {} ) {
	const b = await puppeteer.launch( { executablePath: timChrome(), headless: false,
		args: [ '--use-angle=' + ( process.platform === 'darwin' ? 'metal' : 'default' ), '--enable-gpu', '--ignore-gpu-blocklist',
			`--window-size=${ dienThoai ? 500 : w },${ dienThoai ? 1000 : h + 120 }`,
			'--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows' ] } );
	const p = await b.newPage();
	if ( dienThoai ) {
		await p.emulate( { viewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
			userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } );
	} else await p.setViewport( { width: w, height: h, deviceScaleFactor: dpr } );
	p.on( 'pageerror', ( e ) => console.log( 'LOI TRANG', e.message ) );
	p.on( 'console', ( m ) => { if ( m.type() === 'error' ) console.log( 'CONSOLE', m.text().slice( 0, 200 ) ); } );
	return { b, p };
}

/** Đợi cảnh tải xong và màn chờ tắt hẳn (bấm sớm thì cú bấm rơi vào màn chờ). */
export async function doiTai( p, ms = 120000 ) {
	await p.waitForFunction( 'window.__canh', { timeout: ms } );
	await p.waitForFunction( () => getComputedStyle( document.getElementById( 'tai' ) ).visibility === 'hidden', { timeout: 10000 } );
}

/** Đếm khung hình trong ms mili giây; trả về { fps, khungDaiNhatMs }. */
export const DEM_KHUNG = `async ( ms ) => { let n = 0, max = 0; const t0 = performance.now(); let last = t0;
	await new Promise( ( r ) => { function f() { const t = performance.now(); max = Math.max( max, t - last ); last = t; n ++; if ( t - t0 < ms ) requestAnimationFrame( f ); else r(); } requestAnimationFrame( f ); } );
	return { fps: +( n / ( ms / 1000 ) ).toFixed( 1 ), khungDaiNhatMs: +max.toFixed( 0 ) }; }`;
