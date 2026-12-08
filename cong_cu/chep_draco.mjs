// Chép bộ giải nén Draco (đi kèm three) vào public/draco/ để trang đọc được glb nén Draco.
// Tự chạy trước "npm run dev" và "npm run build" (xem package.json).
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const goc = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const nguon = join( goc, 'node_modules/three/examples/jsm/libs/draco/gltf' );
const dich = join( goc, 'public/draco' );
if ( ! existsSync( nguon ) ) { console.error( 'Chưa có node_modules/three: chạy "npm install" trước.' ); process.exit( 1 ); }
mkdirSync( dich, { recursive: true } );
for ( const f of [ 'draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js' ] ) cpSync( join( nguon, f ), join( dich, f ) );
console.log( 'Đã chép bộ giải nén Draco vào public/draco/' );
