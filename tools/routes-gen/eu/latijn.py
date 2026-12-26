# Griekse en Cyrillische namen in Latijns schrift (gebruikt door closures.py en naam_feat.py)
import re,unicodedata
from unidecode import unidecode
GR=[("ου","ou"),("αυ","av"),("ευ","ev"),("μπ","b"),("γκ","g"),("γγ","ng"),("ντ","nt"),("τσ","ts"),("τζ","tz")]
GM=dict(zip("αβγδεζηθικλμνξοπρστυφχψως",["a","v","g","d","e","z","i","th","i","k","l","m","n","x","o","p","r","s","t","y","f","ch","ps","o","s"]))
NL=re.compile(r"[\u0370-\u03ff\u1f00-\u1fff\u0400-\u04ff]")
# Bulgaars volgens de officiële omzetting (Вихрен = Vihren), Servisch en Macedonisch in hun eigen Latijnse schrift (Матићи = Matići)
BG=dict(zip("абвгдезийклмнопрстуфхъыэ","abvgdeziyklmnoprstufhaye"),**{"ж":"zh","ц":"ts","ч":"ch","ш":"sh","щ":"sht","ь":"y","ю":"yu","я":"ya","ё":"yo"})
SR=dict(zip("абвгдђежзијклмнопрстћуфхцчшйъь","abvgdđežzijklmnoprstćufhcčšja'"),**{"љ":"lj","њ":"nj","џ":"dž","ѓ":"đ","ќ":"ć","ѕ":"dz","ь":""})
def cyr(w,sr):
  M=SR if sr else BG;l=w.lower()
  if not sr:l=re.sub("ия$","ia",l)
  b="".join(M.get(c) if M.get(c) is not None else unidecode(c) if NL.search(c) else c for c in l)
  return b[:1].upper()+b[1:] if w[:1].isupper() else b
def lat(t,sr=False):
  if not NL.search(t):return t
  def word(w):
    if not NL.search(w):return w
    if not re.search(r"[\u0370-\u03ff\u1f00-\u1fff]",w):return "-".join(cyr(q,sr) for q in w.split("-"))
    cap=w[:1].isupper();b="".join(c for c in unicodedata.normalize("NFD",w.lower()) if unicodedata.category(c)!="Mn")
    for a,r in GR:b=b.replace(a,r)
    b="".join(GM.get(c,c) for c in b)
    return b[:1].upper()+b[1:] if cap else b
  return re.sub(r"\S+",lambda m:word(m.group(0)),t)
