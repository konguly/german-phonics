"""Build data/w/<xx>.json: German word -> IPA (espeak-ng 'de', normalised to textbook IPA).
Words: wordfreq German top-N list (letters a-z ä ö ü ß only)."""
import json, re, sys, os, collections
import espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer.backend import EspeakBackend
from phonemizer.separator import Separator
from wordfreq import top_n_list

N = int(sys.argv[1]) if len(sys.argv) > 1 else 120000
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'w')
ok = re.compile(r'^[a-zäöüß]{2,30}$')
words = [w for w in top_n_list('de', N) if ok.match(w)]
extra = [x.lower() for l in open(os.path.join(os.path.dirname(__file__), 'extra_words.txt'), encoding='utf-8') if not l.startswith('#') for x in l.split()] if os.path.exists(os.path.join(os.path.dirname(__file__), 'extra_words.txt')) else []
seen = set(); allw = []
for w in extra + words:
    if w not in seen: seen.add(w); allw.append(w)

be = EspeakBackend('de', with_stress=True, language_switch='remove-flags')
VOW = 'aeiouyøœɛɪʊʏɔəɐɑ'
def norm(p):
    p = p.strip().replace(' ', '')
    p = p.replace('ɑ̃', 'Ã').replace('ɑː', 'aː').replace('ɑ', 'a').replace('Ã', 'ɑ̃')
    p = p.replace('l̩', 'əl').replace('n̩', 'ən').replace('m̩', 'əm')
    p = p.replace('ɜ', 'ɐ').replace('ɔø', 'ɔʏ').replace('ɾ', 'r').replace('ʔ', '').replace('ɚ', 'ɐ')
    # r: after a vowel (or ː) and before a consonant / end -> vocalic ɐ̯ ; otherwise ʁ
    out = []
    for i, ch in enumerate(p):
        if ch == 'r':
            prev = p[i-1] if i else ''
            nxt = p[i+1:].lstrip('ˈˌ')[:1]
            if prev and (prev in VOW or prev == 'ː') and (not nxt or nxt not in VOW + 'ː'):
                out.append('ɐ̯'); continue
            out.append('ʁ'); continue
        out.append(ch)
    p = ''.join(out)
    p = p.replace('ɐɐ̯', 'ɐ').replace('əɐ̯', 'ɐ')
    # ɐ right after a vowel and before a consonant is the non-syllabic r: Geburtstag ʊɐ̯
    p = re.sub(r'(?<=[aeiouyøœɛɪʊʏɔː])ɐ(?![\u032f])(?=[^aeiouyøœɛɪʊʏɔəɐːˈˌ])', 'ɐ̯', p)
    return p

res = {}
B = 2000
for i in range(0, len(allw), B):
    chunk = allw[i:i+B]
    ph = be.phonemize(chunk, separator=Separator(word=' ', phone=''), strip=True)
    for w, p in zip(chunk, ph):
        if ' ' in p.strip():   # espeak split it (abbreviation / letters) -> skip
            continue
        n = norm(p)
        if any(c in n for c in 'ɒðwɹθæʌɜɚ'):   # English (or other) pronunciation -> not German
            continue
        res[w] = n
    print(i, file=sys.stderr)

# espeak gets a few common words wrong
OVERRIDE = {'orange': 'oˈʁɑ̃ʒə', 'orangen': 'oˈʁɑ̃ʒən', 'café': 'kaˈfeː', 'cafés': 'kaˈfeːs', 'garage': 'ɡaˈʁaːʒə',
            'mädchen': 'ˈmɛːtçən', 'tschüss': 'tʃʏs', 'restaurant': 'ʁɛstoˈʁɑ̃'}
res.update(OVERRIDE)
shards = collections.defaultdict(dict)
for w, p in res.items():
    shards[w[:2]][w] = p
for k, d in shards.items():
    with open(os.path.join(OUT, k + '.json'), 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
chars = collections.Counter(''.join(res.values()))
print(len(res), 'words', len(shards), 'shards', file=sys.stderr)
print(sorted(chars.items(), key=lambda x: -x[1]), file=sys.stderr)
