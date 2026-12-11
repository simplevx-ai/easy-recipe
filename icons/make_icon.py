"""쉬운 레시피 아이콘 — 주황 그라데이션 + 흰 냄비(김 세 줄). 사용: python make_icon.py"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
C1, C2 = (234, 88, 12), (245, 158, 11)
INK = (124, 45, 18)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def draw(S, maskable):
    g = Image.new('RGB', (64, 64))
    px = g.load()
    for y in range(64):
        for x in range(64):
            px[x, y] = lerp(C1, C2, (x + y) / 126)
    im = g.resize((S, S), Image.BICUBIC).convert('RGBA')
    d = ImageDraw.Draw(im)
    k = 0.72 if maskable else 1.0
    u = S * k / 100
    o = (S - S * k) / 2
    X = lambda v: o + v * u
    W = (255, 255, 255)
    # 김 세 줄
    for cx in (38, 50, 62):
        d.arc([X(cx - 5), X(14), X(cx + 5), X(26)], 90, 270, fill=W, width=max(2, int(3 * u)))
        d.arc([X(cx - 5), X(24), X(cx + 5), X(36)], 270, 90, fill=W, width=max(2, int(3 * u)))
    # 뚜껑 손잡이·뚜껑
    d.rounded_rectangle([X(44), X(37), X(56), X(43)], radius=3 * u, fill=W)
    d.rounded_rectangle([X(20), X(42), X(80), X(49)], radius=3.5 * u, fill=W)
    # 냄비 몸통·손잡이
    d.rounded_rectangle([X(24), X(50), X(76), X(80)], radius=9 * u, fill=W)
    d.rounded_rectangle([X(12), X(55), X(26), X(61)], radius=3 * u, fill=W)
    d.rounded_rectangle([X(74), X(55), X(88), X(61)], radius=3 * u, fill=W)
    # 몸통 줄
    d.rounded_rectangle([X(32), X(60), X(68), X(64)], radius=2 * u, fill=C1)
    return im


for name, S, m in [('icon-192.png', 192, False), ('icon-512.png', 512, False), ('icon-maskable-512.png', 512, True)]:
    draw(S, m).save(os.path.join(HERE, name))
print('ok')
