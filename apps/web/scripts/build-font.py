"""Готує шрифт сайту з повного Fixel (https://github.com/MacPaw/Fixel, ліцензія OFL).

    pip install fonttools brotli
    python3 scripts/build-font.py FixelVariable.ttf

Лишає українську й латиницю, товщини 400–800 і обидві ширини (вужча для тексту, ширша для заголовків).
Окремий крихітний файл містить лише «₴»: у цінах він менший за цифри, як на цінниках.
"""

import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = Path(__file__).parent.parent / 'src/styles/fonts'
TEXT = (
    'U+20-7E,U+A0,U+A3,U+A7,U+A9,U+AB,U+AD,U+AE,U+B0-B4,U+B7,U+BB-BE,U+C0-FF,U+152-153,U+160-161,U+17D-17E,U+2BC,U+301,'
    'U+401,U+404,U+406-407,U+410-44F,U+451,U+454,U+456-457,U+490-491,U+2013-2014,U+2018-201E,U+2022,U+2026,U+2030,U+20AC,U+20B4,'
    'U+2116,U+2122,U+2190-2193,U+2212'
)


def build(source: str, name: str, unicodes: str, limits: dict) -> None:
    font = instancer.instantiateVariableFont(TTFont(source), limits)
    # Літери «ʼ» у Fixel немає: в українських словах малюємо звичайний апостроф
    for table in font['cmap'].tables:
        if table.isUnicode() and 0x2019 in table.cmap:
            table.cmap[0x2BC] = table.cmap[0x2019]
    options = subset.Options()
    options.flavor = 'woff2'
    options.hinting = False
    options.layout_features = ['kern', 'mark', 'ccmp', 'locl', 'lnum', 'rvrn', 'rlig', 'case']
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=subset.parse_unicodes(unicodes))
    subsetter.subset(font)
    path = OUT / name
    subset.save_font(font, str(path), options)
    print(f'{name}: {path.stat().st_size} Б')


build(sys.argv[1], 'fixel.woff2', TEXT, {'wght': (400, 800)})
build(sys.argv[1], 'fixel-hryvnia.woff2', 'U+20B4', {'wght': (400, 800), 'wdth': 100})
