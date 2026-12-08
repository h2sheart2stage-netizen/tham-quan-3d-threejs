// Đo khung hình/giây ban ngày và ban đêm ở từng điểm nhìn, kèm số tam giác, số lệnh vẽ; chụp ảnh mỗi điểm nhìn.
//   node kiem/do_fps.mjs [địa chỉ trang | thư mục]
// Ảnh: kiem/ket_qua/ngay_N.jpg, dem_N.jpg
// Ban đêm vẽ qua hậu kỳ (bloom) nên số tam giác / lệnh vẽ in ra là của lượt cuối (1), không phải của cảnh.
import { moTrang, moChrome, doiTai, DEM_KHUNG, KET_QUA, ngu } from './_chung.mjs';
import { join } from 'node:path';

const { url, dong } = await moTrang();
const { b, p } = await moChrome();
const t0 = Date.now();
await p.goto( url ); await doiTai( p );
const kq = { taiXongGiay: +( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ), diem: [] };
await p.evaluate( () => document.getElementById( 'mo-dau' ).classList.add( 'an' ) );
const soDiem = await p.evaluate( () => document.querySelectorAll( '#diem button' ).length );
const coDem = await p.evaluate( () => !! document.getElementById( 'nut-dem' ) );
for ( const dem of coDem ? [ false, true ] : [ false ] ) {
	await p.evaluate( ( d ) => window.__canh.datDem( d ), dem );
	for ( let i = 0; i < soDiem; i ++ ) {
		await p.evaluate( ( i ) => document.querySelectorAll( '#diem button' )[ i ].click(), i );
		await ngu( 4500 );                                           // đợi bay tới nơi (tối đa 3,6 s) và tự chỉnh độ phân giải
		const r = await p.evaluate( `(${ DEM_KHUNG })( 2500 )` );
		const info = await p.evaluate( () => { const r = window.__canh.renderer; return { tamGiac: r.info.render.triangles, lenhVe: r.info.render.calls, doPhanGiai: r.getPixelRatio() }; } );
		kq.diem.push( { diem: i + 1, dem, ...r, ...info } );
		await p.screenshot( { path: join( KET_QUA, `${ dem ? 'dem' : 'ngay' }_${ i + 1 }.jpg` ), quality: 82 } );
	}
}
console.log( JSON.stringify( kq, null, 1 ) );
await b.close(); await dong();
