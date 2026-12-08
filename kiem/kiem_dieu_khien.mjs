// Thử điều khiển trên máy tính bằng Chrome thật: phím thật, phím giả do bộ gõ tiếng Việt gửi, bấm sân, kéo nhìn,
// lăn chuột, chặn vật cản, bay tới điểm nhìn.
//   node kiem/kiem_dieu_khien.mjs [địa chỉ trang | thư mục]
// Đứng ở điểm nhìn 1, quay mặt theo hướng camera đó. Mỗi mục in ra số đo, "dat": true/false là tự chấm.
import { moTrang, moChrome, doiTai, KET_QUA, ngu } from './_chung.mjs';
import { join } from 'node:path';

const { url, dong } = await moTrang();
const { b, p } = await moChrome();
await p.goto( url + '?dn=1' ); await doiTai( p );
await p.click( '#vao' ); await ngu( 700 );
if ( ! ( await p.evaluate( () => window.__canh.dk.batDau ) ) ) throw new Error( 'chưa vào được cảnh' );

const vt = () => p.evaluate( () => { const d = window.__canh.dk; return { x: +d.pos.x.toFixed( 3 ), z: +d.pos.z.toFixed( 3 ), yaw: +d.yaw.toFixed( 3 ), y: +d.pos.y.toFixed( 3 ) }; } );
// chỗ đứng gốc: điểm nhìn 1, hạ về tầm mắt, nhìn ngang theo hướng camera
const G = await p.evaluate( () => { const d = window.__canh.dk; return { x: d.pos.x, z: d.pos.z, yaw: d.yaw }; } );
const dat = () => p.evaluate( ( g ) => { const d = window.__canh.dk; d.datViTri( [ g.x, 1.65, g.z ], [ - Math.sin( g.yaw ), 0, - Math.cos( g.yaw ) ] ); d.phim = {}; }, G );
const xa = ( a ) => +Math.hypot( a.x - G.x, a.z - G.z ).toFixed( 3 );
const ghi = async ( ms ) => p.evaluate( async ( ms ) => { const d = window.__canh.dk, out = []; const t0 = performance.now();
	await new Promise( ( r ) => { function f() { out.push( [ performance.now() - t0, d.pos.x, d.pos.y, d.pos.z ] ); if ( performance.now() - t0 < ms ) requestAnimationFrame( f ); else r(); } requestAnimationFrame( f ); } ); return out; }, ms );
// tốc độ trung bình theo từng cửa sổ 0,1 s (đo từng khung thì nhiễu vì giờ khung không đều)
function tocDo( d ) {
	const toc = []; let i0 = 0;
	for ( let i = 1; i < d.length; i ++ ) if ( d[ i ][ 0 ] - d[ i0 ][ 0 ] >= 100 ) {
		toc.push( Math.hypot( d[ i ][ 1 ] - d[ i0 ][ 1 ], d[ i ][ 2 ] - d[ i0 ][ 2 ], d[ i ][ 3 ] - d[ i0 ][ 3 ] ) / ( ( d[ i ][ 0 ] - d[ i0 ][ 0 ] ) / 1000 ) ); i0 = i;
	}
	let giat = 0; for ( let i = 1; i < toc.length; i ++ ) giat = Math.max( giat, Math.abs( toc[ i ] - toc[ i - 1 ] ) );
	return { tocMax: +Math.max( ...toc ).toFixed( 2 ), doiTocMax01s: +giat.toFixed( 2 ) };
}
const kq = {};

// 1. phím thật: giữ W 1 s rồi nhả -> đi được ~1,5–2 m, nhả là dừng (trôi < 0,3 m)
await dat(); await p.keyboard.down( 'KeyW' ); await ngu( 1000 ); await p.keyboard.up( 'KeyW' ); const a1 = await vt(); await ngu( 600 ); const a2 = await vt();
kq.phimThat = { diDuoc: xa( a1 ), troiSauKhiNha: +Math.hypot( a2.x - a1.x, a2.z - a1.z ).toFixed( 3 ) };
kq.phimThat.dat = kq.phimThat.diDuoc > 0.8 && kq.phimThat.troiSauKhiNha < 0.3;
// 2. bộ gõ gửi giả: chỉ có lệnh bấm (phím A mang chữ "ư"), không có lệnh nhả -> phải tự dừng
await dat();
await p.evaluate( () => dispatchEvent( new KeyboardEvent( 'keydown', { code: 'KeyA', key: 'ư' } ) ) );
await ngu( 1500 ); const b1 = await vt(); await ngu( 800 ); const b2 = await vt();
kq.boGoKhongNha = { diDuoc: xa( b1 ), conChay: +Math.hypot( b2.x - b1.x, b2.z - b1.z ).toFixed( 3 ) };
kq.boGoKhongNha.dat = kq.boGoKhongNha.conChay < 0.01;
// 3. lệnh nhả đến trước lệnh bấm giả (tình huống "bấm một cái tự chạy" khi bật Telex)
await dat();
await p.evaluate( () => { dispatchEvent( new KeyboardEvent( 'keyup', { code: 'KeyW', key: 'w' } ) ); dispatchEvent( new KeyboardEvent( 'keydown', { code: 'KeyW', key: 'ư' } ) ); } );
await ngu( 2000 ); const c1 = await vt(); await ngu( 800 ); const c2 = await vt();
kq.nhaTruocBam = { diDuoc: xa( c1 ), conChay: +Math.hypot( c2.x - c1.x, c2.z - c1.z ).toFixed( 3 ) };
kq.nhaTruocBam.dat = kq.nhaTruocBam.conChay < 0.01;
// 4. Cmd + W (đóng tab trên Mac): không được đi
await dat(); await p.evaluate( () => dispatchEvent( new KeyboardEvent( 'keydown', { code: 'KeyW', key: 'w', metaKey: true } ) ) ); await ngu( 800 );
kq.cmdW = { diDuoc: xa( await vt() ) }; kq.cmdW.dat = kq.cmdW.diDuoc < 0.01;
// 5. bấm lên mặt sân phía trước: đi tới đúng chỗ, tăng / giảm tốc êm
await dat();
const dich = await p.evaluate( () => { const d = window.__canh.dk, v = d.diemDat( 720, 700, new ( window.__canh.camera.position.constructor )() ); return v && { x: v.x, z: v.z }; } );
await p.mouse.move( 720, 700 ); await p.mouse.down(); await p.mouse.up();
const duong = await ghi( 4000 ); const e1 = await vt();
kq.bamSan = { dich, saiSo: dich ? +Math.hypot( e1.x - dich.x, e1.z - dich.z ).toFixed( 3 ) : null, ...tocDo( duong ) };
kq.bamSan.dat = !! dich && kq.bamSan.saiSo < 0.1 && kq.bamSan.tocMax < 2.6;          // tới đúng chỗ, không vượt tốc đi bộ
// 6. kéo chuột để nhìn: đổi hướng, không được đi
await dat(); const y0 = ( await vt() ).yaw;
await p.mouse.move( 700, 450 ); await p.mouse.down(); for ( let i = 1; i <= 20; i ++ ) { await p.mouse.move( 700 + i * 10, 450 ); await ngu( 16 ); } await p.mouse.up(); await ngu( 500 );
const f1 = await vt(); kq.keoNhin = { doiHuong: +( f1.yaw - y0 ).toFixed( 3 ), diChuyen: xa( f1 ) };
kq.keoNhin.dat = Math.abs( kq.keoNhin.doiHuong ) > 0.3 && kq.keoNhin.diChuyen < 0.01;
// 7. lăn chuột 2 nấc về trước
await dat(); await p.mouse.move( 720, 450 ); await p.mouse.wheel( { deltaY: -100 } ); await ngu( 60 ); await p.mouse.wheel( { deltaY: -100 } ); await ngu( 2500 );
kq.lanChuot = { diDuoc: xa( await vt() ) }; kq.lanChuot.dat = kq.lanChuot.diDuoc > 1;
// 8. bấm vào giữa vật cản gần nhất: phải dừng sát mép, không ì ạch đẩy vào
const ch = await p.evaluate( () => { const d = window.__canh.dk, V = window.__canh.camera.position.constructor;
	const ds = d.hop.filter( ( h ) => h[ 1 ] - h[ 0 ] > 0.2 && h[ 3 ] - h[ 2 ] > 0.2 ).sort( ( a, b ) => Math.hypot( ( a[ 0 ] + a[ 1 ] ) / 2 - d.pos.x, ( a[ 2 ] + a[ 3 ] ) / 2 - d.pos.z ) - Math.hypot( ( b[ 0 ] + b[ 1 ] ) / 2 - d.pos.x, ( b[ 2 ] + b[ 3 ] ) / 2 - d.pos.z ) );
	const h = ds[ 0 ]; if ( ! h ) return null;
	const cx = ( h[ 0 ] + h[ 1 ] ) / 2, cz = ( h[ 2 ] + h[ 3 ] ) / 2; d.datViTri( [ cx, 1.65, h[ 3 ] + 3 ], [ 0, 0, -1 ] ); d.diToi = new V( cx, 0, cz ); d.ket = 0; return { hop: h, cx, cz }; } );
if ( ch ) {
	await ngu( 4000 ); const v = await vt();
	const trong = v.x > ch.hop[ 0 ] && v.x < ch.hop[ 1 ] && v.z > ch.hop[ 2 ] && v.z < ch.hop[ 3 ];
	kq.chanVatCan = { hop: ch.hop.map( ( x ) => +x.toFixed( 2 ) ), dungO: v, conDiToi: await p.evaluate( () => !! window.__canh.dk.diToi ) };
	kq.chanVatCan.dat = ! trong && ! kq.chanVatCan.conDiToi;
} else kq.chanVatCan = { boQua: 'cảnh không có vật cản' };
// 9. bay tới điểm nhìn cuối: đường bay êm, không khựng
await dat();
await p.evaluate( () => { const bs = document.querySelectorAll( '#diem button' ); bs[ bs.length - 1 ].click(); } );
const bay = await ghi( 3800 );
const khungDai = Math.max( ...bay.slice( 1 ).map( ( v, i ) => v[ 0 ] - bay[ i ][ 0 ] ) );
kq.bay = { ...tocDo( bay ), khungDaiNhatMs: +khungDai.toFixed( 1 ), cuoi: await vt() };
kq.bay.dat = khungDai < 100 && ! ( await p.evaluate( () => window.__canh.dk.bay ) );        // bay xong trong 3,8 s, không khựng
const tong = Object.values( kq ).filter( ( v ) => 'dat' in v );
console.log( JSON.stringify( kq, null, 1 ) );
console.log( `ĐẠT ${ tong.filter( ( v ) => v.dat ).length }/${ tong.length }` );
await p.screenshot( { path: join( KET_QUA, 'dieu_khien.jpg' ), quality: 80 } );
await b.close(); await dong();
