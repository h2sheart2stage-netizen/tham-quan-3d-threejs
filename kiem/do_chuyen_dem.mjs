// Đo khung hình dài nhất khi bấm "Ban đêm" lần đầu (đứng hình vì phải dịch shader) và thời gian tải tới lúc vào được cảnh.
// Có dựng sẵn shader thì khung dài nhất chỉ ~100 ms; không dựng sẵn thì 2–3 giây.
//   node kiem/do_chuyen_dem.mjs [địa chỉ trang | thư mục]
import { moTrang, moChrome, doiTai, DEM_KHUNG, ngu } from './_chung.mjs';

const { url, dong } = await moTrang();
const { b, p } = await moChrome();
const t0 = Date.now();
await p.goto( url ); await doiTai( p );
const tVao = +( ( Date.now() - t0 ) / 1000 ).toFixed( 1 );
if ( ! ( await p.evaluate( () => !! document.getElementById( 'nut-dem' ) ) ) ) { console.log( 'Cảnh không bật chế độ đêm (DEM = null).' ); await b.close(); await dong(); process.exit( 0 ); }
await p.evaluate( () => document.getElementById( 'mo-dau' ).classList.add( 'an' ) ); await ngu( 1500 );
const doKhung = ( ms ) => p.evaluate( `(${ DEM_KHUNG })( ${ ms } )` );
const ngay = await doKhung( 2500 );
const lan1 = p.evaluate( `(${ DEM_KHUNG })( 2500 )` ); await p.evaluate( () => document.getElementById( 'nut-dem' ).click() ); const dem = await lan1;
const lan2 = p.evaluate( `(${ DEM_KHUNG })( 2500 )` ); await p.evaluate( () => document.getElementById( 'nut-dem' ).click() ); const ngay2 = await lan2;
console.log( JSON.stringify( { taiXongGiay: tVao, ngay, bamDemLanDau: dem, bamNgayLai: ngay2, dat: dem.khungDaiNhatMs < 400 }, null, 1 ) );
await b.close(); await dong();
