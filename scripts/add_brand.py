#!/usr/bin/env python3
"""Gắn intro 2,5s + watermark "By Kiên Khúc" vào một game HTML (chạy lại được: khối cũ được thay).
Dùng: python3 add_brand.py game.html "Tên game" [kk-brand.html]"""
import html, os, re, sys

def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    game, title = sys.argv[1], sys.argv[2]
    here = os.path.dirname(os.path.abspath(__file__))
    cands = sys.argv[3:4] or [os.path.join(here, 'kk-brand.html'), os.path.join(here, '..', 'assets', 'kk-brand.html')]
    src = next((c for c in cands if os.path.isfile(c)), None)
    if not src:
        sys.exit('Không tìm thấy kk-brand.html')
    block = open(src, encoding='utf-8').read().replace('{{TITLE}}', html.escape(title)).strip()
    page = open(game, encoding='utf-8').read()
    old = re.compile(r'<!--KK-BRAND-->.*?<!--/KK-BRAND-->', re.S)
    if old.search(page):
        page = old.sub(lambda m: block, page, count=1)
    elif '<!--KK-BRAND-->' in page:
        sys.exit('File đã có khối KK-BRAND kiểu cũ (không có dấu kết thúc): sửa tay.')
    else:
        head_end = page.find('</head>')
        m = re.compile(r'<body[^>]*>', re.I).search(page, max(head_end, 0))
        if not m:
            sys.exit('Không tìm thấy thẻ <body>')
        page = page[:m.end()] + '\n' + block + page[m.end():]
    open(game, 'w', encoding='utf-8').write(page)
    print('Đã gắn intro + watermark vào', game)

if __name__ == '__main__':
    main()
