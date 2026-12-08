#!/bin/bash
# Đưa bản đóng gói dist/ lên GitHub Pages (miễn phí với kho công khai).
# Cần GitHub CLI đã đăng nhập (gh auth login).
#
#   npm run build
#   ./dua_len_web.sh ten-kho                 -> https://<tài-khoản>.github.io/ten-kho/
#   ./dua_len_web.sh to-chuc/ten-kho         (đẩy vào kho của một tổ chức)
#
# Lần đầu: tự tạo kho CÔNG KHAI và bật GitHub Pages. Các lần sau: thay toàn bộ trang bằng một bản duy nhất
# (đẩy đè), kho không phình theo số lần cập nhật. Trang cập nhật sau khoảng 1 phút.
set -e
cd "$(dirname "$0")"
TEN="${1:?Cách dùng: ./dua_len_web.sh ten-kho}"
[ -f dist/index.html ] || { echo "Chưa có dist/: chạy npm run build trước."; exit 1; }
TK=$(gh api user --jq .login)
case "$TEN" in */*) KHO="$TEN" ;; *) KHO="$TK/$TEN" ;; esac
# địa chỉ email ẩn danh GitHub cấp cho tài khoản (không lộ email thật trong lịch sử commit)
EMAIL=$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')
if ! gh repo view "$KHO" >/dev/null 2>&1; then
  gh repo create "$KHO" --public --description "Trang tham quan 3D" >/dev/null
  echo "Đã tạo kho công khai $KHO"
fi
TAM=$(mktemp -d)
cp -R dist/. "$TAM/"
touch "$TAM/.nojekyll"                      # GitHub Pages phục vụ nguyên tệp, không chạy Jekyll
cd "$TAM"
git init -q -b main
git add -A
git -c user.name="$TK" -c user.email="$EMAIL" commit -q -m "Trang tham quan 3D - bản $(date '+%d/%m/%Y %H:%M')"
gh auth setup-git >/dev/null 2>&1 || true
git push -q -f "https://github.com/$KHO.git" main
cd / && rm -rf "$TAM"
if ! gh api "repos/$KHO/pages" >/dev/null 2>&1; then
  gh api -X POST "repos/$KHO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null
  echo "Đã bật GitHub Pages"
fi
URL=$(gh api "repos/$KHO/pages" --jq .html_url 2>/dev/null || true)
echo "Đã đẩy lên $KHO. Trang cập nhật sau khoảng 1 phút: ${URL:-https://${KHO%%/*}.github.io/${KHO#*/}/}"
