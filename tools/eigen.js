// Blijft Skovra zichzelf? Regels en werkwijze: tools/eigen/regels.md
//   node tools/eigen.js           beelden van main en van deze versie naast elkaar + leeg oordeel (ongeveer 11 minuten, een tweede keer op dezelfde dag korter)
//   node tools/eigen.js --check   laat pas door als elk gewijzigd scherm bekeken en goed is (release.sh draait dit)
// Omgeving: OUT=/tmp/eigen  BASIS=origin/main  ONLY=kaart,lopers (enkel om te proberen: dan komt er geen oordeel)  PAR=2
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),crypto=require('crypto'),{execFileSync:x,spawn}=require('child_process');
const ROOT=path.join(__dirname,'..'),OUT=process.env.OUT||'/tmp/eigen',BASIS=process.env.BASIS||'origin/main',OORD=path.join(__dirname,'eigen/oordeel.json');
const ALTIJD=['kaart','route-top','opname-start','opname-klaar','lopers','profiel-cijfers'];
const git=(...a)=>x('git',a,{cwd:ROOT,encoding:'utf8',maxBuffer:1e9}),lees=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
// alles wat het uitzicht bepaalt; routes, versienummer en serverwerk tellen niet mee
const BRON=()=>[...fs.readdirSync(path.join(ROOT,'src')).filter(f=>/\.js$/.test(f)&&!['sw.js','routes.js'].includes(f)).map(f=>'src/'+f),'src/src.html','src/merk.json','site/tools/build.js','site/style.css'].filter(f=>fs.existsSync(path.join(ROOT,f))).sort();
const afdruk=()=>{const h=crypto.createHash('sha256');for(const f of BRON())h.update(f+'\0'+lees(f).replace(/const APPV="\d+"/,''));return h.digest('hex').slice(0,16)};

// ---- wat een machine zelf kan zien ----
function vanzelf(){const fout=[],W=lees('tools/eigen/woorden.txt').split('\n').map(s=>s.trim()).filter(s=>s&&s[0]!=='#');
  for(const f of BRON().filter(f=>/^src\//.test(f)))lees(f).split('\n').forEach((r,i)=>{const waar=`${f}:${i+1}`;
    // enkel tekst die een loper leest: tussen aanhalingstekens of tussen tags, geen namen in de code
    const T=[...r.matchAll(/"([^"]*)"|>([^<>{}]+)</g)].map(m=>m[1]??m[2]).filter(t=>/\s/.test(t)||/^[A-Z]/.test(t));
    for(const w of W){const re=new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}($|[^\\p{L}])`,'iu');if(T.some(t=>re.test(t)))fout.push(`${waar}: "${w}" is een woord van een andere app`)}
    if(/#FC4C02/i.test(r))fout.push(`${waar}: oud Strava-oranje, gebruik #FC5200 en enkel bij Strava zelf`);
    /* .vos = de link View on Strava */if(/#FC5200/i.test(r)&&!/strava|\.vos\{/i.test(r))fout.push(`${waar}: Strava-oranje buiten Strava`)});
  // Jonah 26/12: oranje is enkel het pad en de opname, knoppen en keuzes zijn crème (--knop)
  for(const m of lees('src/src.html').split('</style>')[0].matchAll(/([^{}]*)\{([^{}]*)\}/g))for(const k of m[1].split(','))if(/(\.btn(\.\w+)?|aria-(pressed|selected|checked)=true\]|aria-current=page\])$/.test(k.trim())&&/background:(var\(--acc|#E8743B)/i.test(m[2]))fout.push(`oranje knop: ${k.trim().slice(-60)}, gebruik var(--knop) en var(--knopt)`);
  return fout}
// bladen en pagina's die op main nog niet bestonden
const IDS=h=>new Set([...h.matchAll(/class="(?:sheet|view)[^"]*" id="([\w-]+)"/g)].map(m=>m[1]));
function nieuw(){let oud;try{oud=IDS(git('show',BASIS+':src/src.html'))}catch{return[]}return[...IDS(lees('src/src.html'))].filter(i=>!oud.has(i))}

function check(){const fout=vanzelf();let o=null;try{o=JSON.parse(fs.readFileSync(OORD,'utf8'))}catch{fout.push('er is nog geen oordeel: draai node tools/eigen.js en bekijk de beelden')}
  if(o){if(o.afdruk!==afdruk())fout.push('de schermen veranderden na het oordeel: draai node tools/eigen.js opnieuw');
    const S=Object.entries(o.schermen||{});for(const a of ALTIJD)if(!(o.schermen||{})[a])fout.push(`hoofdscherm ${a} ontbreekt in het oordeel`);
    for(const[n,s]of S){if(s.oordeel!=='goed')fout.push(`${n}: ${s.oordeel?'oordeel is "'+s.oordeel+'"':'nog niet bekeken'}`);else if(!String(s.trail||'').trim()||!String(s.lijkt_op||'').trim())fout.push(`${n}: vul in waaraan je trail ziet en waar het op lijkt`)}}
  if(fout.length){console.log(fout.map(f=>'✗ '+f).join('\n')+'\nRegels: tools/eigen/regels.md');process.exit(1)}
  console.log(`✓ eigen gezicht ok: ${Object.keys(o.schermen).length} schermen bekeken, geen woorden of kleuren van andere apps`)}

// ---- beelden ----
const serveer=map=>new Promise(r=>{const s=http.createServer((q,a)=>{const p=decodeURIComponent(q.url.split('?')[0]).replace(/\.\.+/g,'');const f=[map,ROOT].map(m=>path.join(m,p)).find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());if(!f){a.writeHead(404);return a.end()}
  a.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(a)}).listen(0,()=>r(s))});
const ronde=(poort,uit,only)=>new Promise((r,j)=>{fs.rmSync(uit,{recursive:true,force:true});const p=spawn(process.execPath,[path.join(ROOT,'src/tests/beeldronde.js'),`http://localhost:${poort}/test.html?remote=1`],{env:{...process.env,OUT:uit,ONLY:only||'',VERGELIJK:'1',VIEW:'1',SCALE:'1',W:'393',L:'nl',PAR:process.env.PAR||'2'},stdio:['ignore','ignore','inherit']});p.on('exit',c=>c?j(Error('beeldronde stopte met code '+c)):r())});
async function beelden(){const only=process.env.ONLY||'',begin=afdruk(),oud=fs.mkdtempSync(path.join(os.tmpdir(),'eigen-main-'));let S=[];
  if(!fs.existsSync(path.join(ROOT,'lf/leaflet.js')))throw Error('lf/leaflet.js ontbreekt (npm pack leaflet@1.9.4, map dist naar lf/)');
  try{git('worktree','add','-q','--detach','-f',oud,BASIS);for(const m of[ROOT,oud])x('python3',['src/build.py','--test'],{cwd:m,stdio:'ignore'});
    S=[await serveer(oud),await serveer(ROOT)];
    // de beelden van main blijven die dag bruikbaar: een tweede keer draaien duurt dan half zo lang
    const merk=[git('rev-parse',BASIS).trim(),new Date().toDateString(),only,crypto.createHash('sha256').update(lees('src/tests/beeldronde.js')).digest('hex')].join(' '),mf=OUT+'/oud/van.txt',klaar=fs.existsSync(mf)&&fs.readFileSync(mf,'utf8')===merk;
    await Promise.all([klaar?0:ronde(S[0].address().port,OUT+'/oud',only).then(()=>fs.writeFileSync(mf,merk)),ronde(S[1].address().port,OUT+'/nieuw',only)]);
    await vergelijk(only,begin)}
  finally{S.forEach(s=>s.close());try{git('worktree','remove','--force',oud)}catch{}}}
async function vergelijk(only,begin){const{chromium}=require(process.env.PW||'playwright'),b=await chromium.launch(),pg=await b.newPage({viewport:{width:1640,height:900}});
  const uri=(m,f)=>{try{return`data:image/${/png$/.test(f)?'png':'jpeg'};base64,`+fs.readFileSync(path.join(OUT,m,f)).toString('base64')}catch{return null}};
  const N=fs.readdirSync(OUT+'/nieuw').filter(f=>/\.jpg$/.test(f)).map(f=>f.replace(/-nl-393\.jpg$/,'')),R=[];
  for(const n of N){const a=uri('oud',n+'-nl-393.k.png'),c=uri('nieuw',n+'-nl-393.k.png');
    // deel van het beeld dat verschilt, kaart en korte berichten niet meegeteld
    const d=a&&c?await pg.evaluate(async([a,c])=>{const L=async s=>{const i=new Image();i.src=s;await i.decode();const k=document.createElement('canvas');k.width=i.width;k.height=i.height;const x=k.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,i.width,i.height)},[p,q]=[await L(a),await L(c)];if(p.width!==q.width||p.height!==q.height)return 1;let v=0;for(let i=0;i<p.data.length;i+=4)if(Math.abs(p.data[i]-q.data[i])+Math.abs(p.data[i+1]-q.data[i+1])+Math.abs(p.data[i+2]-q.data[i+2])>60)v++;return v/(p.data.length/4)},[a,c]):1;
    if(d>.002||ALTIJD.includes(n))R.push({n,d})}
  R.sort((a,b)=>b.d-a.d);fs.readdirSync(OUT).filter(f=>/^blad-/.test(f)).forEach(f=>fs.unlinkSync(path.join(OUT,f)));
  for(let i=0;i<R.length;i+=2){const H=R.slice(i,i+2).map(({n,d})=>`<section><h2>${n} <small>${(d*100).toFixed(1).replace('.',',')}% anders</small></h2><div>${['oud','nieuw'].map(m=>`<figure><figcaption>${m==='oud'?'nu live':'deze versie'}</figcaption>${uri(m,n+'-nl-393.jpg')?`<img src="${uri(m,n+'-nl-393.jpg')}">`:'<p>geen beeld</p>'}</figure>`).join('')}</div></section>`).join('');
    await pg.setContent(`<style>body{margin:0;padding:14px;display:flex;gap:24px;background:#f4efe6;font:15px sans-serif;color:#121513}h2{margin:0 0 6px;font-size:20px}small{font-weight:400}section>div{display:flex;gap:8px}figure{margin:0}img{width:386px;display:block}</style>${H}`);await pg.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await pg.screenshot({path:`${OUT}/blad-${String(i/2+1).padStart(2,'0')}.jpg`,type:'jpeg',quality:85,fullPage:true})}
  await b.close();
  const E=nieuw();console.log(`${N.length} schermen vergeleken met ${BASIS}, ${R.length} te bekijken in ${OUT}/blad-*.jpg`);R.forEach(r=>console.log(`  ${r.n} ${(r.d*100).toFixed(1)}%`));
  if(E.length)console.log('! nieuwe bladen in de code: '+E.join(', ')+'. Staan ze niet in src/tests/beeldronde.js, voeg ze dan toe en draai opnieuw.');
  if(only)return console.log('ONLY staat aan: geen oordeel geschreven');
  const o={uitleg:'zie tools/eigen/regels.md: trail = waaraan zie je het (of nvt), lijkt_op = niets of welke app en waarom, oordeel = goed of aanpassen',versie:(lees('src/src.html').match(/const APPV="(\d+)"/)||[])[1],afdruk:begin,schermen:Object.fromEntries(R.map(r=>[r.n,{trail:'',lijkt_op:'',oordeel:''}]).concat(E.map(i=>['nieuw blad '+i,{trail:'',lijkt_op:'',oordeel:''}])))};
  fs.writeFileSync(OORD,JSON.stringify(o,null,1)+'\n');console.log('Vul nu tools/eigen/oordeel.json in en draai node tools/eigen.js --check')}
process.argv.includes('--check')?check():beelden().catch(e=>{console.log('✗ '+e.message);process.exit(1)});
