// Trang tham quan 3D: đi dạo trong một cảnh xuất từ Blender, chạy thẳng trên trình duyệt (three.js, WebGL2).
//
// Đọc public/ do blender/xuat_web.py ghi:
//   du_lieu.json (bắt buộc), canh.glb (bắt buộc), moi_truong.hdr, troi.jpg
//   cay.glb, bong.bin, nguoi.png, san.jpg, san_n.jpg (có thì dùng, không có thì bỏ qua)
// Mọi thứ riêng của từng cảnh nằm trong src/cau_hinh.js.
//
// Tham số trên đường dẫn (để thử, chụp ảnh):  ?dn=2 đứng ở điểm nhìn 2 · ?dem bật đêm ·
//   ?vt=x,y,z,độ_xoay,độ_ngẩng đứng ở vị trí bất kỳ · ?chup giữ khung hình để chụp màn hình
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DiChuyen } from './di_chuyen.js';
import { anhBong, anhCanh, anhTroiDem, CANH_NHAT, CANH_HONG } from './anh_hoa.js';
import { CHU, TEN_DIEM_NHIN, VI_TRI_DAU, BIEN, SAN, VL_CAT_NEN, VAT_LIEU_SANG, DEM } from './cau_hinh.js';

const Q = new URLSearchParams( location.search );
const DT = matchMedia( '(pointer: coarse)' ).matches || /Android|iPhone|iPad/i.test( navigator.userAgent );   // điện thoại / máy tính bảng
const $ = ( id ) => document.getElementById( id );

// chữ trên trang lấy từ cau_hinh.js (các thẻ có data-chu="...")
document.title = CHU.tab;
for ( const e of document.querySelectorAll( '[data-chu]' ) ) e.textContent = CHU[ e.dataset.chu ] ?? '';

// ------------------------------------------------------------------ renderer + cảnh
const renderer = new THREE.WebGLRenderer( { antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has( 'chup' ) } );
const PR_MAX = Math.min( devicePixelRatio, DT ? 1.3 : 1.5 );     // màn Retina vẽ đủ 2x thì quá nặng: 1.5 trông vẫn nét
let pr = PR_MAX; renderer.setPixelRatio( pr ); renderer.setSize( innerWidth, innerHeight );
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
$( 'khung' ).appendChild( renderer.domElement );
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera( 60, innerWidth / innerHeight, 0.05, 700 );
const pmrem = new THREE.PMREMGenerator( renderer );
const ANISO = Math.min( 8, renderer.capabilities.getMaxAnisotropy() );

// ------------------------------------------------------------------ tải dữ liệu (thanh tiến độ theo dung lượng)
function baoLoi( e, chu ) {
	console.error( e );
	$( 'tai-thanh' ).style.background = '#e36a6a';
	document.querySelector( '#tai p' ).textContent = chu || 'Không tải được cảnh 3D trên trình duyệt này. Anh/chị thử mở bằng Chrome hoặc Safari bản mới.';
}
addEventListener( 'unhandledrejection', ( e ) => { if ( ! window.__canh ) baoLoi( e.reason ); } );
const rD = await fetch( 'du_lieu.json' ).catch( () => null );
if ( ! rD || ! rD.ok ) {
	baoLoi( 'thiếu du_lieu.json', 'Chưa có dữ liệu cảnh (public/du_lieu.json). Chạy blender/xuat_web.py trước, xem README.' );
	throw new Error( 'thiếu du_lieu.json' );
}
const D = await rD.json();
const KICH = D.kich_thuoc || {};                    // dung lượng từng tệp (xuat_web.py ghi) để thanh tải chạy đều
const daTai = {}, canTai = new Set();
function tienDo( ten, b ) {
	daTai[ ten ] = Math.min( b, KICH[ ten ] || b );
	let a = 0, t = 0; for ( const k of canTai ) { a += daTai[ k ] || 0; t += KICH[ k ] || 1e6; }
	$( 'tai-thanh' ).style.width = ( 100 * Math.min( 1, a / t ) ).toFixed( 1 ) + '%';
}
const xong = ( ten ) => tienDo( ten, KICH[ ten ] || 1e6 );
const draco = new DRACOLoader();          // three r187 tự kèm bộ giải nén Draco (Vite đóng gói vào dist/assets), không cần chép tay
// trang nhúng có thể cấm WebAssembly: thử dịch một mô-đun rỗng, không được thì dùng bộ giải nén Draco bằng JS thuần
try { await WebAssembly.instantiate( new Uint8Array( [ 0, 97, 115, 109, 1, 0, 0, 0 ] ) ); } catch ( _ ) { draco.setDecoderConfig( { type: 'js' } ); }
const gltf = new GLTFLoader().setDRACOLoader( draco );
const texL = new THREE.TextureLoader();
const taiAnh = ( ten, srgb = true ) => { canTai.add( ten ); return new Promise( ( ok, loi ) => texL.load( ten, ( t ) => { if ( srgb ) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; xong( ten ); ok( t ); }, undefined, loi ) ); };
async function taiBin( ten ) {                                              // tải có báo tiến độ từng phần
	canTai.add( ten );
	const r = await fetch( ten );
	if ( ! r.ok ) throw new Error( ten + ': ' + r.status );
	const rd = r.body.getReader(); const parts = []; let got = 0;
	for ( ;; ) { const { done, value } = await rd.read(); if ( done ) break; parts.push( value ); got += value.length; tienDo( ten, got ); }
	const out = new Uint8Array( got ); let o = 0; for ( const p of parts ) { out.set( p, o ); o += p.length; }
	xong( ten ); return out.buffer;
}
const taiGLB = async ( ten ) => gltf.parseAsync( await taiBin( ten ), './' );
async function taiHDR( ten ) {
	const td = new HDRLoader().parse( await taiBin( ten ) );
	const t = new THREE.DataTexture( td.data, td.width, td.height, THREE.RGBAFormat, td.type );
	t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = true; t.needsUpdate = true;
	return t;
}
const coCay = ( D.cay && D.cay.length ) || ( D.bui && Object.keys( D.bui ).length );
const viec = { canh: taiGLB( 'canh.glb' ), hdr: taiHDR( 'moi_truong.hdr' ), troi: taiAnh( 'troi.jpg' ) };
if ( coCay ) viec.cay = taiGLB( 'cay.glb' );
if ( D.bong ) viec.bong = taiBin( 'bong.bin' );
if ( D.nguoi && D.nguoi.length ) viec.nguoi = taiAnh( 'nguoi.png' );
if ( D.san ) { viec.san = taiAnh( 'san.jpg' ); if ( D.san.phap_tuyen !== false ) viec.sanN = taiAnh( 'san_n.jpg', false ); }
const T = Object.fromEntries( await Promise.all( Object.entries( viec ).map( async ( [ k, p ] ) => [ k, await p ] ) ) );
const hdr = T.hdr;

// ------------------------------------------------------------------ trời, môi trường, mặt trời
hdr.mapping = THREE.EquirectangularReflectionMapping;
const envNgay = pmrem.fromEquirectangular( hdr ).texture;
T.troi.mapping = THREE.EquirectangularReflectionMapping;
scene.background = T.troi; scene.environment = envNgay;
renderer.toneMappingExposure = D.phoi_sang * 1.1;

// mặt trời: xuat_web.py tách khỏi HDR (hoặc lấy đèn Sun) -> DirectionalLight có bóng
const MT = D.mat_troi, E = MT.chieu_sang, Em = Math.max( ...E, 1e-6 );
const sun = new THREE.DirectionalLight( new THREE.Color( E[ 0 ] / Em, E[ 1 ] / Em, E[ 2 ] / Em ), Em );
const huongMT = new THREE.Vector3( ...MT.huong ).normalize();
sun.castShadow = Em > 0.05;
const SM = DT ? 2048 : 4096, SR = DT ? 22 : 30;             // cỡ ảnh bóng, nửa cạnh vùng bóng (m)
sun.shadow.mapSize.set( SM, SM );
Object.assign( sun.shadow.camera, { left: - SR, right: SR, top: SR, bottom: - SR, near: 1, far: 220 } );
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2;
scene.add( sun, sun.target );
const _lx = new THREE.Vector3(), _ly = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3();
_lx.crossVectors( Math.abs( huongMT.y ) > 0.99 ? new THREE.Vector3( 1, 0, 0 ) : new THREE.Vector3( 0, 1, 0 ), huongMT ).normalize(); _ly.crossVectors( huongMT, _lx );
function datBong( tam ) {          // vùng bóng đi theo người xem, bám lưới texel để bóng không rung khi đi
	const tx = 2 * SR / SM; const a = Math.round( tam.dot( _lx ) / tx ) * tx, b = Math.round( tam.dot( _ly ) / tx ) * tx, d = tam.dot( huongMT );
	_c.copy( _lx ).multiplyScalar( a ).addScaledVector( _ly, b ).addScaledVector( huongMT, d );
	sun.target.position.copy( _c ); sun.position.copy( _c ).addScaledVector( huongMT, 120 );
	sun.target.updateMatrixWorld();
}

// ------------------------------------------------------------------ sân (mặt phẳng lớn dán ảnh lặp, nếu có)
if ( D.san ) {
	const lap = SAN.canh / D.san.o_met;
	for ( const t of [ T.san, T.sanN ] ) if ( t ) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set( lap, lap ); }
	const matSan = new THREE.MeshStandardMaterial( { map: T.san, normalMap: T.sanN || null, normalScale: new THREE.Vector2( 0.8, 0.8 ), roughness: 0.72 } );
	const nen = new THREE.Mesh( new THREE.PlaneGeometry( SAN.canh, SAN.canh ), matSan );
	nen.rotation.x = - Math.PI / 2; nen.position.set( SAN.tam[ 0 ], 0, SAN.tam[ 1 ] ); nen.receiveShadow = true; scene.add( nen );
}

// ------------------------------------------------------------------ vật tĩnh
const SANG = [];                                     // vật liệu đổi độ sáng theo ngày / đêm
function suaVatLieu( m ) {
	// ảnh có nền trong (lá, người): cắt bằng alpha test + alphaToCoverage thay vì trong suốt (khỏi phải xếp thứ tự vẽ)
	if ( m.map && ( m.transparent || m.alphaTest > 0 || m.map.format === THREE.RGBAFormat && VL_CAT_NEN.test( m.name ) ) ) {
		m.transparent = false; m.alphaTest = 0.5; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.depthWrite = true;
	}
	if ( m.map ) m.map.anisotropy = ANISO;
	if ( m.userData.sang ) return;
	for ( const q of VAT_LIEU_SANG ) {
		if ( ! q.khop.test( m.name ) ) continue;
		if ( q.anhPhatSang && m.map ) m.emissiveMap = m.map;
		if ( q.mau ) m.emissive.setRGB( ...q.mau );
		m.emissiveIntensity = q.ngay; m.userData.sang = q; SANG.push( m ); break;
	}
}
T.canh.scene.traverse( ( o ) => {
	if ( ! o.isMesh ) return;
	o.castShadow = ! o.name.endsWith( '_k' ); o.receiveShadow = true;           // đuôi _k: xuat_web.py đánh dấu vật không đổ bóng
	suaVatLieu( o.material );
} );
scene.add( T.canh.scene );

// ------------------------------------------------------------------ cây nền (3 mức chi tiết) + bụi: vẽ hàng loạt
function phanMesh( goc ) {
	const out = []; goc.updateMatrixWorld( true );
	goc.traverse( ( m ) => { if ( m.isMesh ) { const g = m.geometry.clone(); g.applyMatrix4( m.matrixWorld ); suaVatLieu( m.material ); out.push( [ g, m.material ] ); } } );
	return out;
}
function banSao( phan, n, chiBong = false ) {
	return phan.map( ( [ g, m ] ) => {
		const im = new THREE.InstancedMesh( g, m, n ); im.frustumCulled = false; im.count = 0;
		if ( chiBong ) { im.castShadow = true; im.layers.set( 2 ); } else { im.castShadow = false; im.receiveShadow = true; }
		scene.add( im ); return im;
	} );
}
const timGoc = ( ten ) => T.cay.scene.getObjectByName( ten );
const MT_CAY = ( D.cay || [] ).map( ( a ) => new THREE.Matrix4().fromArray( a ) );
let CAY = [], CAY_BONG = [], CAU_CAY = [];
if ( MT_CAY.length ) {
	// mắt nhìn: 3 mức chi tiết, chỉ cây trong khung hình. Bóng: bộ riêng ở layer 2, chỉ cây trong vùng bóng
	sun.shadow.camera.layers.enable( 2 );
	CAY = [ 0, 1, 2 ].map( ( l ) => banSao( phanMesh( timGoc( 'CayNen_LOD' + l ) ), MT_CAY.length ) );
	CAY_BONG = [ 1, 2 ].map( ( l ) => banSao( phanMesh( timGoc( 'CayNen_LOD' + l ) ), MT_CAY.length, true ) );
	const cau = new THREE.Box3().setFromObject( timGoc( 'CayNen_LOD0' ) ).getBoundingSphere( new THREE.Sphere() );
	CAU_CAY = MT_CAY.map( ( m ) => new THREE.Sphere( cau.center.clone().applyMatrix4( m ), cau.radius * m.getMaxScaleOnAxis() ) );
}
const LOD_GAN = DT ? [ 10, 26 ] : [ 15, 36 ];         // dưới 15 m: mức 0, dưới 36 m: mức 1, xa hơn: mức 2
const _fr = new THREE.Frustum(), _pv = new THREE.Matrix4();
function chonLOD() {
	if ( ! MT_CAY.length ) return;
	camera.updateMatrixWorld(); _pv.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse ); _fr.setFromProjectionMatrix( _pv );
	const dem = [ 0, 0, 0 ], nb = [ 0, 0 ];
	for ( let i = 0; i < MT_CAY.length; i ++ ) {
		const c = CAU_CAY[ i ];
		if ( c.center.distanceTo( sun.target.position ) < SR * 1.45 + c.radius ) {          // bóng: cây gần dùng mức 1, cây xa dùng mức 2
			const k = c.center.distanceTo( camera.position ) < LOD_GAN[ 0 ] + 6 ? 0 : 1;
			for ( const im of CAY_BONG[ k ] ) im.setMatrixAt( nb[ k ], MT_CAY[ i ] );
			nb[ k ] ++;
		}
		if ( ! _fr.intersectsSphere( c ) ) continue;
		const d = c.center.distanceTo( camera.position ), l = d < LOD_GAN[ 0 ] ? 0 : d < LOD_GAN[ 1 ] ? 1 : 2;
		for ( const im of CAY[ l ] ) im.setMatrixAt( dem[ l ], MT_CAY[ i ] );
		dem[ l ] ++;
	}
	CAY.forEach( ( ims, l ) => ims.forEach( ( im ) => { im.count = dem[ l ]; im.instanceMatrix.needsUpdate = true; } ) );
	CAY_BONG.forEach( ( ims, k ) => ims.forEach( ( im ) => { im.count = nb[ k ]; im.instanceMatrix.needsUpdate = true; } ) );
}
for ( const [ ten, mats ] of Object.entries( D.bui || {} ) ) {
	const ims = banSao( phanMesh( timGoc( ten ) ), mats.length );
	ims.forEach( ( im ) => { im.castShadow = true; } );
	mats.forEach( ( a, i ) => ims.forEach( ( im ) => im.setMatrixAt( i, new THREE.Matrix4().fromArray( a ) ) ) );
	ims.forEach( ( im ) => { im.count = mats.length; im.instanceMatrix.needsUpdate = true; } );
}

// ------------------------------------------------------------------ bông hoa + cánh rơi: mỗi bông là một tấm ảnh vẽ hàng loạt
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _n = new THREE.Vector3(), _p = new THREE.Vector3();
const HOA = [];
if ( D.bong ) {
	const F = new Float32Array( T.bong ), NB = D.bong.so_bong, NC = D.bong.so_canh;
	function hangHoa( geo, map, off, n, toiThieu ) {
		const mat = new THREE.MeshStandardMaterial( { map, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.55,
			emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.1 } );
		const im = new THREE.InstancedMesh( geo, mat, n ); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
		const col = new THREE.Color(), cN = new THREE.Color( ...CANH_NHAT ), cH = new THREE.Color( ...CANH_HONG );
		for ( let i = 0; i < n; i ++ ) {
			const k = ( off + i ) * 10;                                   // 10 số mỗi bông: tâm, pháp tuyến, trục x, cỡ
			_p.set( F[ k ], F[ k + 1 ], F[ k + 2 ] ); _n.set( F[ k + 3 ], F[ k + 4 ], F[ k + 5 ] ); _x.set( F[ k + 6 ], F[ k + 7 ], F[ k + 8 ] );
			const s = Math.max( F[ k + 9 ], toiThieu ); _y.crossVectors( _n, _x );
			_m.makeBasis( _x.multiplyScalar( s ), _y.multiplyScalar( s ), _n.multiplyScalar( s ) ).setPosition( _p );
			im.setMatrixAt( i, _m );
			const h = Math.sin( _p.x * 3.1 + _p.y * 5.7 + _p.z * 2.3 ) * 0.5 + 0.5;          // nhiễu theo vị trí: chùm nhạt, chùm hồng
			col.setRGB( 1, 1, 1 ).lerp( cH.clone().multiply( new THREE.Color( 1 / cN.r, 1 / cN.g, 1 / cN.b ) ), h * 0.85 ); im.setColorAt( i, col );
		}
		scene.add( im ); HOA.push( im ); return im;
	}
	hangHoa( new THREE.PlaneGeometry( 2, 2 ), anhBong( renderer ), 0, NB, 0.012 );
	hangHoa( new THREE.PlaneGeometry( 1, 1 ).translate( 0.5, 0, 0 ), anhCanh( renderer ), NB, NC, 0.01 ).castShadow = false;
}

// ------------------------------------------------------------------ người (ảnh cắt nền luôn quay về người xem)
const NG = D.nguoi || [];
let nguoi = null;
if ( NG.length ) {
	const geoNg = new THREE.PlaneGeometry( 1, 1 ).translate( 0, 0.5, 0 );
	const aUv = new Float32Array( NG.length * 4 );                       // vùng ảnh của từng người trong tấm ảnh chung
	NG.forEach( ( a, i ) => aUv.set( [ a[ 7 ], a[ 8 ], a[ 9 ], a[ 10 ] ], i * 4 ) );
	geoNg.setAttribute( 'aUv', new THREE.InstancedBufferAttribute( aUv, 4 ) );
	const uvSua = ( sh ) => {
		sh.vertexShader = 'attribute vec4 aUv;\n' + sh.vertexShader.replace( '#include <uv_vertex>',
			'#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vec2( mix( aUv.x, aUv.y, uv.x ), mix( aUv.z, aUv.w, uv.y ) );\n#endif' );
	};
	T.nguoi.anisotropy = ANISO;
	const matNg = new THREE.MeshStandardMaterial( { map: T.nguoi, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.75, side: THREE.DoubleSide } );
	matNg.onBeforeCompile = uvSua;
	nguoi = new THREE.InstancedMesh( geoNg, matNg, NG.length );
	nguoi.customDepthMaterial = new THREE.MeshDepthMaterial( { map: T.nguoi, alphaTest: 0.5, depthPacking: THREE.RGBADepthPacking } );
	nguoi.customDepthMaterial.onBeforeCompile = uvSua;                    // bóng đổ cũng theo hình người, không phải hình chữ nhật
	nguoi.castShadow = nguoi.receiveShadow = true; nguoi.frustumCulled = false; scene.add( nguoi );
}
const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _up = new THREE.Vector3( 0, 1, 0 );
function quayNguoi() {
	if ( ! nguoi ) return;
	NG.forEach( ( a, i ) => {
		const yaw = Math.atan2( camera.position.x - a[ 0 ], camera.position.z - a[ 2 ] );
		_q.setFromAxisAngle( _up, yaw ); const w = a[ 4 ] - a[ 3 ], h = a[ 6 ] - a[ 5 ];
		_p.set( ( a[ 3 ] + a[ 4 ] ) / 2, 0, 0 ).applyQuaternion( _q ).add( _x.set( a[ 0 ], a[ 1 ] + a[ 5 ], a[ 2 ] ) );
		_m.compose( _p, _q, _s.set( w, h, 1 ) ); nguoi.setMatrixAt( i, _m );
	} );
	nguoi.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ chế độ đêm
const NHOM_DEM = new THREE.Group(); NHOM_DEM.visible = false; scene.add( NHOM_DEM );
let envDem = null, troiDem = null;
const v3 = ( p ) => new THREE.Vector3( p[ 0 ], p[ 2 ], - p[ 1 ] );           // Blender (x, y, z) -> three (x, z, -y)
const W2I = ( w ) => w / ( 4 * Math.PI );                                    // đèn điểm / đèn rọi Blender (W) -> cường độ three (cd)
/** Một đèn theo toạ độ Blender: 'diem' = PointLight; 'roi' = SpotLight; 'vung' (đèn vùng) = SpotLight cùng cường độ đỉnh P/π. */
function taoDen( d ) {
	const col = new THREE.Color().setRGB( ...d.mau );
	if ( d.loai === 'diem' ) {
		const p = new THREE.PointLight( col, W2I( d.w ), 0, 2 ); p.position.copy( v3( d.vi_tri ) ); NHOM_DEM.add( p ); return;
	}
	const w = d.loai === 'vung' ? d.w * 4 : d.w;                            // W2I(4P) = P/π
	const goc = Math.min( Math.PI / 2, THREE.MathUtils.degToRad( ( d.goc || 90 ) / 2 ) );
	const s = new THREE.SpotLight( col, W2I( w ), 0, goc, d.mem ?? ( d.loai === 'vung' ? 1 : 0.6 ), 2 );
	s.position.copy( v3( d.vi_tri ) ); s.target.position.copy( v3( d.vi_tri ) ).addScaledVector( v3( d.huong || [ 0, 0, -1 ] ), 10 );
	NHOM_DEM.add( s, s.target );
}
function taoDem() {
	// môi trường đêm = HDR ban ngày nhân màu xanh thẫm rất tối
	const src = hdr.image, data = src.data, out = new data.constructor( data.length ), tint = DEM.moiTruong;
	const half = data instanceof Uint16Array;
	for ( let i = 0; i < data.length; i += 4 ) {
		for ( let c = 0; c < 3; c ++ ) {
			const v = half ? THREE.DataUtils.fromHalfFloat( data[ i + c ] ) : data[ i + c ];
			out[ i + c ] = half ? THREE.DataUtils.toHalfFloat( v * tint[ c ] ) : v * tint[ c ];
		}
		out[ i + 3 ] = data[ i + 3 ];
	}
	const t = new THREE.DataTexture( out, src.width, src.height, THREE.RGBAFormat, hdr.type ); t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true;
	envDem = pmrem.fromEquirectangular( t ).texture; troiDem = anhTroiDem();
	for ( const d of DEM.den || D.den_dem || [] ) taoDen( d );
	// cây nền ban đêm gần như chỉ còn bóng đen: dùng vật liệu không nhận đèn cho nhẹ (đỡ tính hàng chục đèn trên hàng nghìn lớp lá)
	for ( const ims of CAY ) for ( const im of ims ) {
		const m = im.material;
		im.userData.matDem = new THREE.MeshBasicMaterial( { map: m.map, color: new THREE.Color( ...DEM.mauCay ), alphaTest: m.alphaTest, alphaToCoverage: m.alphaToCoverage, side: m.side } );
		im.userData.matNgay = m;
	}
}
let dem = false, composer = null;
function datDem( on ) {
	if ( on && ! DEM ) return;
	dem = on; if ( on && ! envDem ) taoDem();
	NHOM_DEM.visible = on; sun.visible = ! on;
	scene.environment = on ? envDem : envNgay; scene.background = on ? troiDem : T.troi;
	renderer.toneMappingExposure = on ? DEM.phoiSang : D.phoi_sang * 1.1;
	for ( const m of SANG ) m.emissiveIntensity = on ? m.userData.sang.dem : m.userData.sang.ngay;
	for ( const ims of CAY ) for ( const im of ims ) if ( im.userData.matDem ) im.material = on ? im.userData.matDem : im.userData.matNgay;
	pr = Math.min( pr, on ? 1.25 : PR_MAX ); renderer.setPixelRatio( pr );   // đêm nhiều đèn: hạ độ phân giải một chút
	for ( const im of HOA ) im.material.emissiveIntensity = on ? 0.0 : 0.1;
	if ( on && ! composer ) {
		const rt = new THREE.WebGLRenderTarget( 1, 1, { type: THREE.HalfFloatType, samples: 4 } );
		const b = DEM.bloom;
		composer = new EffectComposer( renderer, rt ); composer.addPass( new RenderPass( scene, camera ) );
		composer.addPass( new UnrealBloomPass( new THREE.Vector2( innerWidth, innerHeight ), b.manh, b.banKinh, b.nguong ) );
		composer.addPass( new OutputPass() );
	}
	if ( on ) { composer.setPixelRatio( pr ); composer.setSize( innerWidth, innerHeight ); }   // khung bloom luôn cùng độ phân giải với màn hình
	$( 'nut-dem' ).textContent = on ? 'Ban ngày' : 'Ban đêm';
}

// ------------------------------------------------------------------ đi lại
const DN = D.diem_nhin;
const dk = new DiChuyen( camera, renderer.domElement, D.vat_can || [], BIEN || D.bien );
dk.datViTri( VI_TRI_DAU || DN[ 0 ].vi_tri, DN[ 0 ].huong );
// vòng tròn trên mặt sân: chỗ sẽ đi tới khi bấm (rê chuột), và đích đang đi tới
const vong = new THREE.Group(), matVong = [ 0.8, 0.14 ].map( ( o ) => Object.assign( new THREE.MeshBasicMaterial( { color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false } ), { userData: { o } } ) );
vong.add( new THREE.Mesh( new THREE.RingGeometry( 0.2, 0.245, 56 ).rotateX( - Math.PI / 2 ), matVong[ 0 ] ), new THREE.Mesh( new THREE.CircleGeometry( 0.2, 56 ).rotateX( - Math.PI / 2 ), matVong[ 1 ] ) );
vong.renderOrder = 3; vong.visible = false; scene.add( vong );
let doVong = 0; const _vg = new THREE.Vector3();
function capNhatVong( dt ) {
	let p = dk.diToi;
	if ( ! p && ! DT && dk.batDau && dk.chuot.trong && ! dk.bay && ! ( dk.keo && dk.keo.dangKeo ) ) p = dk.diemDat( dk.chuot.x, dk.chuot.y, _vg );
	doVong += ( ( p ? 1 : 0 ) - doVong ) * ( 1 - Math.exp( - dt * 14 ) );
	if ( p ) vong.position.set( p.x, 0.02, p.z );
	vong.visible = doVong > 0.01; for ( const m of matVong ) m.opacity = m.userData.o * doVong * ( dem ? 0.5 : 1 );
}
for ( const d of DN ) {
	const b = document.createElement( 'button' ); b.textContent = TEN_DIEM_NHIN[ d.ten ] || d.ten;
	b.onclick = ( e ) => { e.stopPropagation(); dk.bayToi( d.vi_tri, d.huong ); };
	$( 'diem' ).appendChild( b );
}
if ( DEM ) $( 'nut-dem' ).onclick = ( e ) => { e.stopPropagation(); datDem( ! dem ); };
else $( 'nut-dem' ).remove();
$( 'nut-full' ).onclick = ( e ) => {
	e.stopPropagation();
	if ( document.fullscreenElement ) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch( () => {} );
};
$( 'nut-hd' ).onclick = ( e ) => { e.stopPropagation(); $( 'huong-dan' ).classList.toggle( 'an' ); };
$( 'huong-dan' ).onclick = () => $( 'huong-dan' ).classList.add( 'an' );
document.body.classList.toggle( 'dt', DT );

function resize() {
	// góc nhìn ngang cố định ~78° (dọc ~70° trên điện thoại đứng): màn rộng hay hẹp đều thấy đủ cảnh
	const a = innerWidth / innerHeight;
	camera.fov = a >= 1 ? THREE.MathUtils.radToDeg( 2 * Math.atan( Math.tan( THREE.MathUtils.degToRad( 78 ) / 2 ) / a ) ) : Math.min( 82, THREE.MathUtils.radToDeg( 2 * Math.atan( Math.tan( THREE.MathUtils.degToRad( 70 ) / 2 ) / a ) ) );
	camera.fov = Math.max( camera.fov, 48 ); camera.aspect = a; camera.updateProjectionMatrix();
	renderer.setSize( innerWidth, innerHeight ); if ( composer ) { composer.setPixelRatio( pr ); composer.setSize( innerWidth, innerHeight ); }
}
addEventListener( 'resize', resize ); resize();

// ------------------------------------------------------------------ vòng lặp
const clock = new THREE.Timer(); let dem10 = 0, tb = 1 / 60, giay = 0;
function veKhung() {
	clock.update(); const dt = Math.min( clock.getDelta(), 0.1 );
	dk.update( dt ); capNhatVong( dt );
	dk.huongNgang( _f ); datBong( _c.copy( camera.position ).addScaledVector( _f, SR * 0.45 ).setY( 0 ) );   // vùng bóng lệch ra trước mặt
	if ( ( dem10 ++ ) % 3 === 0 ) chonLOD();
	quayNguoi();
	if ( dem && composer ) composer.render(); else renderer.render( scene, camera );
	// tự hạ độ phân giải nếu máy chậm (dưới ~34 khung/giây), tự nâng lại khi dư sức
	tb += ( dt - tb ) * 0.05; giay += dt;
	const prTran = dem ? Math.min( PR_MAX, 1.25 ) : PR_MAX;
	if ( giay > 2.5 && tb > 1 / 34 && pr > 0.75 ) { pr = Math.max( 0.75, pr - 0.25 ); renderer.setPixelRatio( pr ); resize(); giay = 0; }
	else if ( giay > 4 && tb < 1 / 58 && pr < prTran ) { pr = Math.min( prTran, pr + 0.25 ); renderer.setPixelRatio( pr ); resize(); giay = 0; }
	if ( giay > 4 ) giay = 0;
}
chonLOD(); quayNguoi();
// Dựng sẵn shader cả đêm lẫn ngày khi màn chờ còn che: nếu không, lần đầu bấm "Ban đêm" trang đứng hình 2–3 giây
// (mỗi đèn thêm vào bắt three dịch lại shader của mọi vật liệu). three giữ shader theo vật liệu nên đổi qua lại về sau không phải dịch lại.
$( 'tai-chu' ).textContent = DEM ? 'Đang dựng ánh sáng ngày và đêm…' : 'Đang dựng ánh sáng…';
const pr0 = pr;
try {
	if ( DEM ) { datDem( true ); await renderer.compileAsync( scene, camera ); composer.render(); datDem( false ); }
	await renderer.compileAsync( scene, camera ); renderer.render( scene, camera );
} catch ( e ) { console.warn( 'dựng sẵn shader:', e ); if ( dem ) datDem( false ); }
pr = pr0; renderer.setPixelRatio( pr ); resize();
renderer.setAnimationLoop( veKhung );
if ( Q.has( 'dem' ) ) datDem( true );
const dn = Q.get( 'dn' ); if ( dn ) { const d = DN[ + dn - 1 ]; if ( d ) dk.datViTri( d.vi_tri, d.huong ); }
if ( Q.has( 'vt' ) ) { const v = Q.get( 'vt' ).split( ',' ).map( Number ); dk.pos.set( v[ 0 ], v[ 1 ], v[ 2 ] ); dk.mat = dk.matDich = v[ 1 ]; dk.datHuong( THREE.MathUtils.degToRad( v[ 3 ] || 0 ), THREE.MathUtils.degToRad( v[ 4 ] || 0 ) ); }
$( 'tai' ).classList.add( 'xong' );
$( 'vao' ).onclick = () => { $( 'mo-dau' ).classList.add( 'an' ); dk.batDau = true; };
// cho các bài thử trong kiem/ đọc trạng thái
window.__canh = { scene, camera, renderer, dk, datDem, sun, NHOM_DEM, get composer() { return composer; }, set composer( v ) { composer = v; } };
