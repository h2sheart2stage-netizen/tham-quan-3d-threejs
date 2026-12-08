// Ảnh vẽ bằng canvas, khỏi phải tải:
//  - anhTroiDem(): nền trời đêm có sao (dùng cho mọi cảnh có chế độ đêm).
//  - anhBong(), anhCanh(): bông và cánh anh đào, chỉ dùng khi cảnh có bông (du_lieu.json "bong").
//    Hình và màu theo vật liệu AnhDao_Bong_That của cảnh cổng lễ hội (VÍ DỤ): cảnh có hoa khác thì vẽ lại hình, đổi màu.
import * as THREE from 'three';

const hex = ( h ) => [ 1, 3, 5 ].map( ( i ) => parseInt( h.slice( i, i + 2 ), 16 ) / 255 );
const toLin = ( c ) => c.map( ( x ) => ( x <= 0.04045 ? x / 12.92 : ( ( x + 0.055 ) / 1.055 ) ** 2.4 ) );
const toSrgb = ( c ) => c.map( ( x ) => ( x <= 0.0031308 ? x * 12.92 : 1.055 * Math.max( x, 0 ) ** ( 1 / 2.4 ) - 0.055 ) );
const mix = ( a, b, t ) => a.map( ( x, i ) => x + ( b[ i ] - x ) * t );
const css = ( c ) => { const s = toSrgb( c ); return `rgb(${s.map( ( x ) => Math.round( Math.min( 1, Math.max( 0, x ) ) * 255 ) ).join( ',' )})`; };

// màu theo bán kính thật d (đơn vị: bán kính bông = 1), như ColorRamp + MapRange của vật liệu AnhDao_Bong_That
const VANG = toLin( hex( '#E8C15A' ) ), MAT = toLin( hex( '#C8487A' ) ), HONG = toLin( hex( '#F2A9C2' ) );
export const CANH_NHAT = toLin( hex( '#FFF1F5' ) ), CANH_HONG = toLin( hex( '#F6B3CA' ) );
function ramp( d ) {
	if ( d <= 0 ) return VANG;
	if ( d < 0.08 ) return mix( VANG, MAT, d / 0.08 );
	if ( d < 0.3 ) return mix( MAT, HONG, ( d - 0.08 ) / 0.22 );
	return HONG;
}
function mauTai( d ) {
	const fr = Math.min( 1, Math.max( 0, ( 0.34 - d ) / 0.24 ) );
	return mix( CANH_NHAT, ramp( d ), fr );
}
const banKinh = ( th ) => {
	const ph = ( ( ( th / ( 2 * Math.PI / 5 ) ) % 1 + 1 ) % 1 - 0.5 ) * 2;
	return 0.38 + 0.62 * Math.abs( Math.cos( ph * Math.PI / 2 ) ) ** 0.6 - 0.17 * Math.max( 0, 1 - Math.abs( ph ) / 0.15 );
};

function tex( cv, renderer ) {
	const t = new THREE.CanvasTexture( cv );
	t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min( 8, renderer.capabilities.getMaxAnisotropy() );
	t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
	return t;
}

/** Bông 5 cánh khía: ảnh vuông phủ [-1, 1]² của mặt phẳng bông (trục x = hướng góc 0 của mẫu). */
export function anhBong( renderer, N = 256 ) {
	const cv = document.createElement( 'canvas' ); cv.width = cv.height = N;
	const g = cv.getContext( '2d' ); const R = N / 2 - 1;
	g.translate( N / 2, N / 2 ); g.scale( R, -R );                       // trục y hướng lên như mặt phẳng bông
	g.beginPath();
	for ( let i = 0; i <= 400; i ++ ) {
		const th = 2 * Math.PI * i / 400, r = banKinh( th );
		i ? g.lineTo( r * Math.cos( th ), r * Math.sin( th ) ) : g.moveTo( r, 0 );
	}
	g.closePath();
	const gr = g.createRadialGradient( 0, 0, 0, 0, 0, 1 );
	for ( const d of [ 0, 0.03, 0.06, 0.08, 0.11, 0.14, 0.18, 0.22, 0.26, 0.3, 0.34, 0.6, 1 ] ) gr.addColorStop( d, css( mauTai( d ) ) );
	g.fillStyle = gr; g.fill();
	// gân cánh mờ
	g.save(); g.clip(); g.globalAlpha = 0.16; g.strokeStyle = css( MAT ); g.lineWidth = 0.008;
	for ( let k = 0; k < 5; k ++ ) {
		const c = ( k + 0.5 ) * 2 * Math.PI / 5;
		for ( let j = -2; j <= 2; j ++ ) {
			const a = c + j * 0.11; g.beginPath(); g.moveTo( 0.1 * Math.cos( a ), 0.1 * Math.sin( a ) );
			g.quadraticCurveTo( 0.45 * Math.cos( a + j * 0.03 ), 0.45 * Math.sin( a + j * 0.03 ), 0.72 * Math.cos( a + j * 0.06 ), 0.72 * Math.sin( a + j * 0.06 ) ); g.stroke();
		}
	}
	g.restore();
	// nhuỵ: chỉ mảnh + bao phấn vàng
	g.lineWidth = 0.012; g.strokeStyle = css( mix( HONG, CANH_NHAT, 0.4 ) );
	for ( let k = 0; k < 14; k ++ ) {
		const a = k * 2.399, r = 0.17 + 0.07 * ( ( k * 7 ) % 3 ) / 2;
		g.beginPath(); g.moveTo( 0, 0 ); g.lineTo( r * Math.cos( a ), r * Math.sin( a ) ); g.stroke();
		g.beginPath(); g.arc( r * Math.cos( a ), r * Math.sin( a ), 0.026, 0, 2 * Math.PI ); g.fillStyle = css( toLin( hex( '#F2C94C' ) ) ); g.fill();
	}
	return tex( cv, renderer );
}

/** Cánh rơi: phủ x ∈ [0, 1], y ∈ [-0.5, 0.5]; gốc cánh ở x = 0. */
export function anhCanh( renderer, N = 128 ) {
	const cv = document.createElement( 'canvas' ); cv.width = cv.height = N;
	const g = cv.getContext( '2d' );
	g.translate( 0, N / 2 ); g.scale( N - 1, -( N - 1 ) );
	g.beginPath(); g.moveTo( 0, 0 );
	for ( let i = 0; i <= 40; i ++ ) {
		const t = Math.PI * ( i / 40 - 0.5 ); let x = 0.5 + 0.5 * Math.cos( t ); const y = 0.36 * Math.sin( t ) * ( 0.6 + 0.4 * x );
		x -= 0.12 * Math.max( 0, 1 - Math.abs( t ) / 0.16 );
		g.lineTo( x, y );
	}
	g.closePath();
	const gr = g.createLinearGradient( 0, 0, 1, 0 );
	for ( const x of [ 0, 0.3, 0.6, 1 ] ) gr.addColorStop( x, css( mauTai( 0.25 + 0.3 * x ) ) );
	g.fillStyle = gr; g.fill();
	return tex( cv, renderer );
}

/** Nền trời đêm: dải xanh thẫm có sao nhỏ (equirect). */
export function anhTroiDem( N = 2048 ) {
	const cv = document.createElement( 'canvas' ); cv.width = N; cv.height = N / 2;
	const g = cv.getContext( '2d' );
	const gr = g.createLinearGradient( 0, 0, 0, N / 2 );
	gr.addColorStop( 0, '#050a1c' ); gr.addColorStop( 0.3, '#0a1430' ); gr.addColorStop( 0.47, '#14224a' ); gr.addColorStop( 0.5, '#1c2b55' ); gr.addColorStop( 0.53, '#121a30' ); gr.addColorStop( 1, '#06070b' );
	g.fillStyle = gr; g.fillRect( 0, 0, N, N / 2 );
	let s = 7; const rnd = () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
	for ( let i = 0; i < 900; i ++ ) {
		const y = rnd() ** 1.6 * N * 0.23, x = rnd() * N, a = 0.25 + 0.75 * rnd() ** 3;
		g.fillStyle = `rgba(230,236,255,${a})`; g.fillRect( x, y, rnd() < 0.08 ? 2 : 1, 1 );
	}
	const t = new THREE.CanvasTexture( cv ); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
	return t;
}
