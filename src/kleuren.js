// ---------- alle kleuren van kaart en grafieken, op één plek (Jonah, 26/12: de kleuren van ondergrond en routes waren niet goed) ----------
// Natuurtinten: smal pad licht als een spoor in het bos, bosweg mos, grind oker, verhard leisteen, drukke weg baksteen.
// Ook voor kleurenblinden uit elkaar te houden (rood-groen): kleinste verschil tussen twee soorten ging van 5 naar 9.
// Waarschuwingen (rood, oranje, bergschaal T1-T6) en de lichte navigatiekaart (navkaart.js) staan hier bewust niet in.
const KL={
  pad:"#f1e9d2",paadje:"#cdbdb0",bos:"#6fa063",grind:"#e0b35c",verhard:"#93a9c4",druk:"#ae544a",onb:"#3b4740",
  aarde:"#95592d",rots:"#7d7d77",verdicht:"#e1cdbc",zand:"#f3e6ab",modder:"#6b4c31",
  route:"#E8743B",gelopen:"#8a7766",route2:"#c2a57e",route3:"#b0705a",start:"#8cc08a",kies:"#ffdf9a",
  hart:"#d9777c",cadans:"#a99cc8",vermogen:"#e0b35c",
  z1:"#93a9c4",z2:"#6fa063",z3:"#e0b35c",z4:"#d98a4b",z5:"#b9504a",
  op2:"#b9504a",op1:"#d98a4b",vlak:"#9aa8a0",af1:"#93a9c4",af2:"#5f7d9e"};
for(const k in KL)document.documentElement.style.setProperty("--k-"+k,KL[k]);
