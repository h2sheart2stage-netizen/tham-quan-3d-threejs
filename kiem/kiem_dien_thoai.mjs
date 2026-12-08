// Thử điều khiển cảm ứng (giả lập iPhone trên Chrome thật): tốc độ cần điều khiển theo độ kéo, ngón bị "mất" lệnh nhả,
// chạm sân để đi tới, vuốt để nhìn.
//   node kiem/kiem_dien_thoai.mjs [địa chỉ trang | thư mục]
import { moTrang, moChrome, doiTai, KET_QUA, ngu } from './_chung.mjs';
import { join } from 'node:path';

const { url, dong } = await moTrang();
const { b, p } = await moChrome( { dienThoai: true } );
await p.goto( url + '?dn=1' ); await doiTai( p );
await p.tap( '#vao' ); await ngu( 700 );
const cdp = await p.createCDPSession();
const t = ( type, pts ) => cdp.send( 'Input.dispatchTouchEvent', { type, touchPoints: pts } );
const vt = () => p.evaluate( () => { const d = window.__canh.dk; return { x: +d.pos.x.toFixed( 3 ), z: +d.pos.z.toFixed( 3 ), yaw: +d.yaw.toFixed( 3 ) }; } );
const G = await p.evaluate( () => { const d = window.__canh.dk; return { x: d.pos.x, z: d.pos.z, yaw: d.yaw }; } );
const dat = () => p.evaluate( ( g ) => { const d = window.__canh.dk; d.datViTri( [ g.x, 1.65, g.z ], [ - Math.sin( g.yaw ), 0, - Math.cos( g.yaw ) ] ); }, G );
const quang = ( a, c ) => Math.hypot( a.x - c.x, a.z - c.z );
const kq = {};
// tốc độ theo độ kéo cần (m/giây, đo 1,5 s sau khi đã tăng tốc): phải tăng dần, không nhảy bậc
const toc = [];
for ( const keo of [ 20, 40, 47, 56 ] ) {
	await dat();
	await t( 'touchStart', [ { x: 90, y: 650, id: 1 } ] ); await t( 'touchMove', [ { x: 90, y: 650 - keo, id: 1 } ] );
	await ngu( 700 ); const a = await vt(); await ngu( 1500 ); const c = await vt();
	await t( 'touchEnd', [ { x: 90, y: 650 - keo, id: 1 } ] ); await ngu( 300 );
	toc.push( +( quang( a, c ) / 1.5 ).toFixed( 2 ) );
}
kq.tocTheoDoKeo = { keo: [ 20, 40, 47, 56 ], toc, dat: toc.every( ( v, i ) => i === 0 || v >= toc[ i - 1 ] ) && toc[ 3 ] > 1 };
// mất lệnh nhả: đang giữ cần, trình duyệt báo một lần chạm mới mà danh sách ngón không còn ngón cũ -> cần phải tự nhả
await dat();
await t( 'touchStart', [ { x: 90, y: 650, id: 1 } ] ); await t( 'touchMove', [ { x: 90, y: 600, id: 1 } ] ); await ngu( 500 );
await p.evaluate( () => { const d = window.__canh.renderer.domElement, t2 = new Touch( { identifier: 9, target: d, clientX: 300, clientY: 300 } );
	d.dispatchEvent( new TouchEvent( 'touchstart', { touches: [ t2 ], changedTouches: [ t2 ], cancelable: true, bubbles: true } ) );
	d.dispatchEvent( new TouchEvent( 'touchend', { touches: [], changedTouches: [ t2 ], cancelable: true, bubbles: true } ) ); } );
await ngu( 800 ); const m1 = await vt(); await ngu( 1000 ); const m2 = await vt();
kq.matLenhNha = { canConGiu: await p.evaluate( () => !! window.__canh.dk.joy ), conChay: +quang( m1, m2 ).toFixed( 3 ) };
kq.matLenhNha.dat = ! kq.matLenhNha.canConGiu && kq.matLenhNha.conChay < 0.01;
await t( 'touchEnd', [] ); await ngu( 200 );
// chạm nhẹ lên mặt sân ở nửa phải màn hình
await dat(); await ngu( 150 );
const dich = await p.evaluate( () => { const v = window.__canh.dk.diemDat( 280, 640, new ( window.__canh.camera.position.constructor )() ); return v && { x: +v.x.toFixed( 2 ), z: +v.z.toFixed( 2 ) }; } );
await t( 'touchStart', [ { x: 280, y: 640, id: 3 } ] ); await ngu( 80 ); await t( 'touchEnd', [ { x: 280, y: 640, id: 3 } ] );
await ngu( 4500 ); const d1 = await vt();
kq.chamSan = { dich, toi: d1, saiSo: dich ? +quang( d1, dich ).toFixed( 3 ) : null };
kq.chamSan.dat = !! dich && ( kq.chamSan.saiSo < 0.1 || await p.evaluate( () => ! window.__canh.dk.diToi ) ) && quang( d1, G ) > 0.5;
// vuốt nhìn ở nửa phải: đổi hướng, không được đi
await dat();
await t( 'touchStart', [ { x: 300, y: 400, id: 4 } ] ); for ( let i = 1; i <= 10; i ++ ) { await t( 'touchMove', [ { x: 300 - i * 8, y: 400, id: 4 } ] ); await ngu( 20 ); } await t( 'touchEnd', [ { x: 220, y: 400, id: 4 } ] );
await ngu( 500 ); const v1 = await vt(); kq.vuotNhin = { doiHuong: +( v1.yaw - G.yaw ).toFixed( 3 ), diChuyen: +quang( v1, G ).toFixed( 3 ) };
kq.vuotNhin.dat = Math.abs( kq.vuotNhin.doiHuong ) > 0.2 && kq.vuotNhin.diChuyen < 0.01;
const tong = Object.values( kq );
console.log( JSON.stringify( kq, null, 1 ) );
console.log( `ĐẠT ${ tong.filter( ( v ) => v.dat ).length }/${ tong.length }` );
await p.screenshot( { path: join( KET_QUA, 'dien_thoai.jpg' ), quality: 80 } );
await b.close(); await dong();
