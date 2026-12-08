// Đi lại kiểu góc nhìn người, làm cho khách không quen chơi game:
//  máy tính: kéo chuột để nhìn, bấm lên mặt sân để đi tới đó, lăn chuột để tiến / lùi; phím mũi tên, W A S D vẫn dùng được.
//  điện thoại: nửa trái là cần đi, nửa phải vuốt để nhìn, chạm nhẹ lên mặt sân để đi tới đó.
// Bộ gõ tiếng Việt (EVKey, Unikey, OpenKey...) chặn W A S D rồi tự gửi ký tự giả (ư, â, đ...), có khi lệnh nhả phím
// đến trước lệnh bấm giả. Phím nào trông như do bộ gõ gửi thì chỉ giữ trong một nhịp ngắn, không được nhắc lại là tự nhả,
// nên không bao giờ bị kẹt "bấm một cái tự chạy".
// Va chạm: người là hình tròn bán kính R trên mặt sân, vật cản là hộp chữ nhật [x0, x1, z0, z1] (xuat_web.py tính sẵn).
// Mặt sân coi là phẳng ở y = 0 (cảnh có dốc, bậc thang thì phải sửa diemDat() và độ cao mắt).
// File này dùng chung cho mọi cảnh, không có gì riêng của cảnh nào.
import * as THREE from 'three';

const MAT_NGUOI = 1.65, R = 0.28, DI = 1.9, CHAY = 4.6;   // tầm mắt (m), bán kính người (m), tốc độ đi / chạy (m/giây)
const NHIP_GO = 0.55;                    // giây: phím do bộ gõ gửi giả tự nhả sau chừng này nếu không lặp lại
const CHU_GO = { 'ư': 'KeyW', 'ơ': 'KeyW', 'ă': 'KeyW', w: 'KeyW', 'â': 'KeyA', a: 'KeyA', s: 'KeyS', 'đ': 'KeyD', d: 'KeyD', q: 'KeyQ', e: 'KeyE', 'ê': 'KeyE' };
const XA_NHAT = 30;                      // m: bấm xa hơn thì không đi
const muot = ( t ) => t * t * t * ( t * ( 6 * t - 15 ) + 10 );     // nhanh dần rồi chậm dần, êm hơn bậc ba
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();

export class DiChuyen {

	constructor( camera, dom, vatCan, bien ) {
		this.camera = camera; this.dom = dom; this.hop = vatCan; this.bien = bien;
		this.pos = new THREE.Vector3( 0, MAT_NGUOI, 14 ); this.yaw = 0; this.pitch = 0; this.yawDich = 0; this.pitchDich = 0;
		this.vel = new THREE.Vector2(); this.mat = MAT_NGUOI; this.matDich = MAT_NGUOI;
		this.phim = {}; this.joy = null; this.nhin = null; this.keo = null; this.bay = null; this.diToi = null; this.ket = 0;
		this.chuot = { x: 0, y: 0, trong: false };
		this.batDau = false;
		this._ganSuKien();
	}

	datViTri( p, huong ) {
		this.pos.set( p[ 0 ], p[ 1 ], p[ 2 ] ); this.mat = this.matDich = p[ 1 ];
		this.datHuong( Math.atan2( - huong[ 0 ], - huong[ 2 ] ), Math.asin( THREE.MathUtils.clamp( huong[ 1 ], -1, 1 ) ) );
		this.bay = this.diToi = null; this.vel.set( 0, 0 );
	}

	datHuong( yaw, pitch ) { this.yaw = this.yawDich = yaw; this.pitch = this.pitchDich = pitch; }

	/** Bay mượt tới một điểm nhìn; đường bay hơi vồng lên để không chui qua người, bồn hoa. */
	bayToi( p, huong ) {
		let yaw1 = Math.atan2( - huong[ 0 ], - huong[ 2 ] ); const dy = ( ( yaw1 - this.yaw + Math.PI ) % ( 2 * Math.PI ) + 2 * Math.PI ) % ( 2 * Math.PI ) - Math.PI;
		yaw1 = this.yaw + dy;
		const p1 = new THREE.Vector3( p[ 0 ], p[ 1 ], p[ 2 ] ), xa = this.pos.distanceTo( p1 );
		this.bay = { t: 0, T: THREE.MathUtils.clamp( 1.3 + xa * 0.1 + Math.abs( dy ) * 0.35, 1.6, 3.6 ), p0: this.pos.clone(), p1, y0: this.yaw, y1: yaw1,
			q0: this.pitch, q1: Math.asin( THREE.MathUtils.clamp( huong[ 1 ], -1, 1 ) ), vong: Math.min( 1.4, xa * 0.07 ) };
		this.diToi = null; this.vel.set( 0, 0 );
	}

	/** Điểm trên mặt sân dưới con trỏ / ngón tay, hoặc null nếu trỏ lên trời hay quá xa. */
	diemDat( x, y, out ) {
		const r = this.dom.getBoundingClientRect();
		_ndc.set( ( x - r.left ) / r.width * 2 - 1, - ( y - r.top ) / r.height * 2 + 1 );
		_ray.setFromCamera( _ndc, this.camera );
		const o = _ray.ray.origin, d = _ray.ray.direction;
		if ( d.y > - 0.03 ) return null;
		const t = - o.y / d.y; if ( t * Math.hypot( d.x, d.z ) > XA_NHAT ) return null;
		return out.set( o.x + d.x * t, 0, o.z + d.z * t );
	}

	_diToiDiem( x, y ) {
		const p = this.diemDat( x, y, new THREE.Vector3() ); if ( ! p ) return;
		const b = this.bien; p.x = THREE.MathUtils.clamp( p.x, b[ 0 ], b[ 1 ] ); p.z = THREE.MathUtils.clamp( p.z, b[ 2 ], b[ 3 ] );
		this.bay = null; this.diToi = p; this.ket = 0;
	}

	// mã phím thật của sự kiện; sự kiện do bộ gõ tiếng Việt gửi giả có ký tự không khớp phím (vd phím A mà ra "ư")
	_docPhim( e ) {
		const c = e.code || '', k = ( e.key || '' ).toLowerCase();
		if ( c.startsWith( 'Key' ) && k.length === 1 && k !== c.slice( 3 ).toLowerCase() ) return { ma: CHU_GO[ k ] || null, gia: true };
		if ( ! c ) return { ma: CHU_GO[ k ] || null, gia: true };
		return { ma: c, gia: false };
	}

	_thaHet() { this.phim = {}; this.keo = null; this._thaCan(); this.nhin = null; this.dom.style.cursor = ''; }

	_thaCan() { if ( this.joy ) { this.joy = null; document.getElementById( 'can' ).classList.remove( 'hien' ); } }

	_ganSuKien() {
		const d = this.dom, now = () => performance.now() / 1000;
		// ---- bàn phím
		addEventListener( 'keydown', ( e ) => {
			if ( e.metaKey || e.ctrlKey || e.altKey ) return;                 // Cmd+phím trên Mac không gửi lệnh nhả phím
			const { ma, gia } = this._docPhim( e ); if ( ! ma ) return;
			if ( ma.startsWith( 'Arrow' ) || ma === 'Space' ) e.preventDefault();
			this.phim[ ma ] = gia ? Math.max( this.phim[ ma ] || 0, now() + NHIP_GO ) : Infinity;
			if ( this.bay && /^(Key[WASD]|Arrow)/.test( ma ) ) this.bay = null;     // đang bay mà bấm đi: dừng bay, đi tiếp từ đó
		} );
		addEventListener( 'keyup', ( e ) => {
			if ( e.key === 'Meta' || e.key === 'Control' ) { this.phim = {}; return; }
			const { ma, gia } = this._docPhim( e ); if ( ma && ! gia ) delete this.phim[ ma ];
		} );
		addEventListener( 'blur', () => this._thaHet() );
		document.addEventListener( 'visibilitychange', () => { if ( document.hidden ) this._thaHet(); } );
		// ---- chuột: kéo để nhìn, bấm (không kéo) lên mặt sân để đi tới, lăn để tiến / lùi
		d.style.cursor = '';
		d.addEventListener( 'mousedown', ( e ) => {
			if ( e.button !== 0 || ! this.batDau || this.joy || this.nhin ) return;
			this.keo = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: now(), dangKeo: false };
		} );
		addEventListener( 'mousemove', ( e ) => {
			this.chuot.x = e.clientX; this.chuot.y = e.clientY; this.chuot.trong = e.target === d;
			const k = this.keo; if ( ! k ) return;
			if ( ! k.dangKeo && Math.hypot( e.clientX - k.x0, e.clientY - k.y0 ) > 5 ) { k.dangKeo = true; d.style.cursor = 'grabbing'; }
			if ( k.dangKeo ) this._xoay( e.clientX - k.x, e.clientY - k.y, 0.0036 );
			k.x = e.clientX; k.y = e.clientY;
		} );
		addEventListener( 'mouseup', ( e ) => {
			const k = this.keo; this.keo = null; d.style.cursor = '';
			if ( k && ! k.dangKeo && e.button === 0 && now() - k.t0 < 0.6 ) this._diToiDiem( e.clientX, e.clientY );
		} );
		d.addEventListener( 'mouseleave', () => { this.chuot.trong = false; } );
		d.addEventListener( 'wheel', ( e ) => {
			e.preventDefault(); if ( ! this.batDau ) return;
			const buoc = THREE.MathUtils.clamp( - e.deltaY * ( e.deltaMode === 1 ? 0.4 : 0.012 ), -3, 3 );
			const goc = this.diToi ? this.diToi : this.pos, fx = - Math.sin( this.yaw ), fz = - Math.cos( this.yaw );
			const p = new THREE.Vector3( goc.x + fx * buoc, 0, goc.z + fz * buoc );
			const dx = p.x - this.pos.x, dz = p.z - this.pos.z, L = Math.hypot( dx, dz );
			if ( L > 8 ) { p.x = this.pos.x + dx / L * 8; p.z = this.pos.z + dz / L * 8; }
			const b = this.bien; p.x = THREE.MathUtils.clamp( p.x, b[ 0 ], b[ 1 ] ); p.z = THREE.MathUtils.clamp( p.z, b[ 2 ], b[ 3 ] );
			this.bay = null; this.diToi = p; this.ket = 0;
		}, { passive: false } );
		// ---- cảm ứng: nửa trái = cần đi, nửa phải = vuốt nhìn; chạm nhẹ = đi tới chỗ chạm
		const joyEl = document.getElementById( 'can' ), num = document.getElementById( 'can-num' );
		const conCham = ( e, id ) => { for ( const t of e.touches ) if ( t.identifier === id ) return true; return false; };
		const donDep = ( e ) => {                                          // ngón đã rời mà trình duyệt không báo: tự nhả
			if ( this.joy && ! conCham( e, this.joy.id ) ) this._thaCan();
			if ( this.nhin && ! conCham( e, this.nhin.id ) ) this.nhin = null;
		};
		d.addEventListener( 'touchstart', ( e ) => {
			donDep( e );
			for ( const t of e.changedTouches ) {
				if ( t.clientX < innerWidth * 0.45 && ! this.joy ) {
					this.joy = { id: t.identifier, x0: t.clientX, y0: t.clientY, dx: 0, dy: 0 }; this.bay = null; this.diToi = null;
					joyEl.style.left = t.clientX + 'px'; joyEl.style.top = t.clientY + 'px'; joyEl.classList.add( 'hien' ); num.style.transform = 'translate(-50%,-50%)';
				} else if ( ! this.nhin ) this.nhin = { id: t.identifier, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t0: now(), dangKeo: false };
			}
			e.preventDefault();
		}, { passive: false } );
		d.addEventListener( 'touchmove', ( e ) => {
			for ( const t of e.changedTouches ) {
				if ( this.joy && t.identifier === this.joy.id ) {
					let dx = t.clientX - this.joy.x0, dy = t.clientY - this.joy.y0; const L = Math.hypot( dx, dy ), M = 56;
					if ( L > M ) { dx *= M / L; dy *= M / L; }
					this.joy.dx = dx / M; this.joy.dy = dy / M; num.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
				} else if ( this.nhin && t.identifier === this.nhin.id ) {
					const n = this.nhin;
					if ( ! n.dangKeo && Math.hypot( t.clientX - n.x0, t.clientY - n.y0 ) > 9 ) n.dangKeo = true;
					if ( n.dangKeo ) this._xoay( t.clientX - n.x, t.clientY - n.y, 0.0055 );
					n.x = t.clientX; n.y = t.clientY;
				}
			}
			e.preventDefault();
		}, { passive: false } );
		const het = ( e ) => {
			for ( const t of e.changedTouches ) {
				if ( this.joy && t.identifier === this.joy.id ) this._thaCan();
				if ( this.nhin && t.identifier === this.nhin.id ) {
					const n = this.nhin; this.nhin = null;
					if ( e.type === 'touchend' && ! n.dangKeo && now() - n.t0 < 0.4 ) this._diToiDiem( t.clientX, t.clientY );
				}
			}
			donDep( e );
		};
		d.addEventListener( 'touchend', het ); d.addEventListener( 'touchcancel', het );
		addEventListener( 'touchend', donDep ); addEventListener( 'touchcancel', donDep );
	}

	_xoay( dx, dy, k ) {
		if ( this.bay ) return;
		this.yawDich -= dx * k; this.pitchDich = THREE.MathUtils.clamp( this.pitchDich - dy * k, -1.35, 1.35 );
	}

	_vaCham( p ) {
		const b = this.bien; p.x = THREE.MathUtils.clamp( p.x, b[ 0 ], b[ 1 ] ); p.z = THREE.MathUtils.clamp( p.z, b[ 2 ], b[ 3 ] );
		for ( let lap = 0; lap < 3; lap ++ ) {
			for ( const h of this.hop ) {
				if ( p.x < h[ 0 ] - R || p.x > h[ 1 ] + R || p.z < h[ 2 ] - R || p.z > h[ 3 ] + R ) continue;
				const qx = THREE.MathUtils.clamp( p.x, h[ 0 ], h[ 1 ] ), qz = THREE.MathUtils.clamp( p.z, h[ 2 ], h[ 3 ] );
				let dx = p.x - qx, dz = p.z - qz; const L = Math.hypot( dx, dz );
				if ( L >= R ) continue;
				if ( L > 1e-6 ) { p.x = qx + dx / L * R; p.z = qz + dz / L * R; } else {            // tâm lọt vào trong hộp: đẩy ra cạnh gần nhất
					const m = [ p.x - h[ 0 ], h[ 1 ] - p.x, p.z - h[ 2 ], h[ 3 ] - p.z ], i = m.indexOf( Math.min( ...m ) );
					if ( i === 0 ) p.x = h[ 0 ] - R; else if ( i === 1 ) p.x = h[ 1 ] + R; else if ( i === 2 ) p.z = h[ 2 ] - R; else p.z = h[ 3 ] + R;
				}
			}
		}
	}

	_giu( ma, t ) { const v = this.phim[ ma ]; if ( v === undefined ) return false; if ( v > t ) return true; delete this.phim[ ma ]; return false; }

	update( dt ) {
		if ( this.bay ) {
			const b = this.bay; b.t += dt; const u = Math.min( 1, b.t / b.T ), k = muot( u );
			this.pos.lerpVectors( b.p0, b.p1, k ); this.pos.y += b.vong * Math.sin( Math.PI * k );
			this.datHuong( b.y0 + ( b.y1 - b.y0 ) * k, b.q0 + ( b.q1 - b.q0 ) * k );
			this.mat = this.matDich = this.pos.y;
			if ( u >= 1 ) { this.bay = null; this.mat = this.matDich = b.p1.y; }
		} else {
			const t = performance.now() / 1000, G = ( ma ) => this._giu( ma, t );
			let f = 0, s = 0;
			if ( G( 'KeyW' ) || G( 'ArrowUp' ) ) f += 1; if ( G( 'KeyS' ) || G( 'ArrowDown' ) ) f -= 1;
			if ( G( 'KeyD' ) || G( 'ArrowRight' ) ) s += 1; if ( G( 'KeyA' ) || G( 'ArrowLeft' ) ) s -= 1;
			if ( G( 'KeyQ' ) ) this.yawDich += 1.5 * dt; if ( G( 'KeyE' ) ) this.yawDich -= 1.5 * dt;
			let v = ( G( 'ShiftLeft' ) || G( 'ShiftRight' ) ) ? CHAY : DI;
			if ( this.joy ) {
				// cần điều khiển: tốc độ tăng liên tục theo độ kéo (không nhảy bậc), kéo hết cỡ thì đi nhanh
				const m = Math.min( 1, Math.hypot( this.joy.dx, this.joy.dy ) );
				if ( m > 0.12 ) { f = - this.joy.dy / m; s = this.joy.dx / m; v = m < 0.8 ? DI * ( m - 0.12 ) / 0.68 : DI + ( CHAY * 0.8 - DI ) * ( m - 0.8 ) / 0.2; }
			}
			let L = Math.hypot( f, s ); if ( L > 1 ) { f /= L; s /= L; L = 1; }
			const sy = Math.sin( this.yaw ), cy = Math.cos( this.yaw );
			let tx = ( - sy * f + cy * s ) * v, tz = ( - cy * f - sy * s ) * v;
			if ( L > 0 ) this.diToi = null;
			else if ( this.diToi ) {                                            // đi tới điểm đã bấm, chậm dần khi tới nơi
				const dx = this.diToi.x - this.pos.x, dz = this.diToi.z - this.pos.z, d = Math.hypot( dx, dz );
				if ( d < 0.04 ) this.diToi = null;
				else { const w = Math.min( DI * 1.2, d * 2.2 ); tx = dx / d * w; tz = dz / d * w; L = 1; }
			}
			const a = 1 - Math.exp( - dt * ( L > 0 ? 7 : 9 ) );
			this.vel.x += ( tx - this.vel.x ) * a; this.vel.y += ( tz - this.vel.y ) * a;
			if ( L > 0 ) this.matDich = MAT_NGUOI;                                         // rời điểm nhìn: hạ dần về tầm mắt người
			const x0 = this.pos.x, z0 = this.pos.z;
			this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt;
			this._vaCham( this.pos );
			// bị vật cản chặn khi đang tự đi: dừng lại, không ì ạch đẩy vào tường
			if ( this.diToi ) {
				const muon = Math.hypot( this.vel.x, this.vel.y ) * dt, duoc = Math.hypot( this.pos.x - x0, this.pos.z - z0 );
				this.ket = ( muon > 0.002 && duoc < muon * 0.3 ) ? this.ket + dt : 0;
				if ( this.ket > 0.25 ) { this.diToi = null; this.vel.set( 0, 0 ); }
			}
			this.mat += ( this.matDich - this.mat ) * ( 1 - Math.exp( - dt * 2.2 ) ); this.pos.y = this.mat;
			// hướng nhìn đuổi theo hướng đích: chuột / ngón tay giật cục vẫn ra chuyển động êm
			const c = 1 - Math.exp( - dt * 18 );
			this.yaw += ( this.yawDich - this.yaw ) * c; this.pitch += ( this.pitchDich - this.pitch ) * c;
		}
		this.camera.position.copy( this.pos );
		this.camera.rotation.set( this.pitch, this.yaw, 0, 'YXZ' );
	}

	/** Hướng nhìn ngang (để dời vùng bóng đổ ra phía trước người xem). */
	huongNgang( out ) { return out.set( - Math.sin( this.yaw ), 0, - Math.cos( this.yaw ) ); }
}
