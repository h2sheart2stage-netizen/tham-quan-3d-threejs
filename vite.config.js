import { defineConfig } from 'vite';
// base './': thư mục dist chép đi đâu cũng chạy (GitHub Pages, ổ đĩa, máy chủ bất kỳ).
export default defineConfig( {
	base: './',
	server: { port: 5193, host: true },          // host: true để điện thoại cùng Wi-Fi mở được bằng địa chỉ IP của máy
	preview: { port: 5194, host: true },
	optimizeDeps: { exclude: [ 'three' ] },
	build: { target: 'esnext', chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 }
} );
