// Đóng gói skill thành một thư mục tự đủ + file zip để tải về nạp cho Claude / agent khác:
//   npm run dong-goi-skill
// Ra: ban_skill/tham-quan-3d-web/      (SKILL.md, tham_khao/, mau/ = toàn bộ mã mẫu của kho này)
//     ban_skill/tham-quan-3d-web.zip   (đưa lên trang Releases của GitHub; app Claude nạp thẳng file zip này)
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const GOC = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const TEN = 'tham-quan-3d-web';
const RA = join( GOC, 'ban_skill' ), SK = join( RA, TEN ), MAU = join( SK, 'mau' );
if ( ! existsSync( join( GOC, 'skill', TEN, 'SKILL.md' ) ) ) { console.error( 'Chỉ chạy được trong kho gốc (cần thư mục skill/' + TEN + ').' ); process.exit( 1 ); }
rmSync( RA, { recursive: true, force: true } );
mkdirSync( MAU, { recursive: true } );
cpSync( join( GOC, 'skill', TEN ), SK, { recursive: true } );
// mã mẫu: những gì cần để làm lại cho cảnh khác (không có node_modules, dữ liệu xuất, ảnh minh hoạ)
for ( const f of [ 'src', 'blender', 'kiem', 'cong_cu', 'vi_du_cong', 'index.html', 'vite.config.js', 'package.json', 'package-lock.json', 'dua_len_web.sh', '.gitignore', 'LICENSE' ] ) {
	if ( existsSync( join( GOC, f ) ) ) cpSync( join( GOC, f ), join( MAU, f ), { recursive: true, filter: ( p ) => ! /kiem[\\/]ket_qua|\.DS_Store/.test( p ) } );
}
cpSync( join( GOC, 'LICENSE' ), join( SK, 'LICENSE' ) );
const zip = join( RA, TEN + '.zip' );
if ( process.platform === 'win32' ) execFileSync( 'powershell', [ '-NoProfile', '-Command', `Compress-Archive -Path '${ SK }' -DestinationPath '${ zip }' -Force` ] );
else execFileSync( 'zip', [ '-rq', '-X', zip, TEN ], { cwd: RA } );
console.log( 'Skill:', SK, '\nZip  :', zip, '\nTệp  :', readdirSync( SK ).join( ', ' ) );
