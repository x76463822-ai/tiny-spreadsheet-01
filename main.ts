// Spreadsheet evaluator (SPEC.md subset): MAKEFUN_INPUT_DIR in,
// MAKEFUN_OUTPUT_DIR/<id>/values.txt out. Values: number, string, boolean, null, error.
import*as fs from'node:fs';
const isE=(v)=>typeof v==='object'&&v!==null;
const[DIV,VAL,REF,NAM,NA,NUM,CIRC]='#DIV/0! #VALUE! #REF! #NAME? #N/A #NUM! #CIRC!'.split(' ').map((e)=>({e})),M=Math;
const R='\\$?[A-Z]\\$?[1-9]\\d{0,2}';
function lex(s){return[...s.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?)|("(?:[^"]|"")*")|(${R}(?::${R})?)(?![\\w.(])|([A-Za-z_][\\w.]*)|(<>|<=|>=|[-+*/^&=<>%(),])|\\s+`,'g'))]
.filter((m)=>m[0]>' ').map((m)=>m[1]?['v',+m[1]]:m[2]?['v',m[2].slice(1,-1).replaceAll('""','"')]:m[3]?['r',...m[3].replaceAll('$','').split(':').map((t)=>[t.charCodeAt(0)-64,+t.slice(1)])]:m[4]?['w',m[4].toUpperCase()]:['o',m[5]]);}
// Rects: [g, c1, r1, c2, r2]; a cell reaching itself is #CIRC!.
function sheet(text){
// Parser: a closure per node; ref/range nodes carry .q rects.
function parse(src){const ts=lex(src);let i=0;const refs=[];
const op=(v)=>ts[i]?.[1]===v&&ts[i][0]==='o';
const lvl=(next,ops)=>{let a=next();
while(ops.includes(ts[i]?.[1])){const o=ts[i++][1],l=a,b=next();a=()=>bin(o,l(),b());}
return a;};
function prim(){const t=ts[i++];
if(t[0]==='v')return()=>t[1];
if(t[0]==='r'){const a=t[1],b=t[2]||a;
const g=['g',...a.map((v,k)=>M.min(v,b[k])),...a.map((v,k)=>M.max(v,b[k]))];
refs.push(g);const f=t[2]?()=>VAL:()=>val(a[0],a[1]);f.q=g;return f;}
if(t[0]==='w'){if(op('(')){i++;const args=[];
if(!op(')'))do args.push(cmp());while(op(',')?++i:0);
i++;return()=>FN(t[1],args);}
return()=>({TRUE:true,FALSE:false})[t[1]]??NAM;}
const e=cmp();i++;return e;}
function un(){let a;
if(op('-')||op('+')){const o=ts[i++][1],u=un();
a=o==='+'?()=>u():()=>{const x=N(u());return isE(x)?x:-x;};}
else a=prim();
while(op('%')){i++;const l=a;a=()=>{const x=N(l());return isE(x)?x:x/100;};}
return a;}
let cmp=un;
for(const ops of['^','*/','+-','&','=;<>;<;>;<=;>=']){const p=cmp;cmp=()=>lvl(p,ops);}
return[cmp(),refs];}
const at=new Map(),forms=[];
for(const line of text.split('\n')){
if(!line)continue;const t=line.indexOf('\t'),s=line.slice(t+1);
const c=line.charCodeAt(0)-64,r=+line.slice(1,t);
if(s[0]==='='){const[ast,refs]=parse(s.slice(1));at.set(r*32+c,{f:1,ast,refs});forms.push([line.slice(0,t),c,r]);}
else at.set(r*32+c,{f:0,v:s[0]==="'"?s.slice(1):s==='TRUE'?true:s==='FALSE'?false:/^-?\d+(\.\d+)?$/.test(s)?+s:s});}
for(const[,x]of at){if(!x.f)continue;const d=x.d=[];
for(const q of x.refs)
for(let r=q[2];r<=q[4];r++)for(let c=q[1];c<=q[3];c++){const k=r*32+c,y=at.get(k);if(y&&y.f)d.push(k);}}
const reach=(t,k,seen)=>{for(const m of at.get(k).d){
if(m===t||!seen.has(m)&&(seen.add(m),reach(t,m,seen)))return true;}
return false;};
for(const[k,x]of at)if(x.f&&reach(k,k,new Set([k])))x.c=1;
const val=(c,r)=>{const x=at.get(r*32+c);
return!x?null:!x.f?x.v:x.c?CIRC:x.v??(x.v=x.ast()??0);};
const NT=/^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%?)\s*$/;
const IN=(v)=>typeof v==='number';
const IS=(v)=>typeof v==='string';
const IB=(v)=>typeof v==='boolean';
const N=(v)=>{if(IN(v)||isE(v))return v;if(v===null)return 0;
if(IB(v))return+v;const m=NT.exec(v);return m===null?VAL:m[2]?+m[1]/100:+m[1];};
const T=(v)=>IS(v)?v:v===null?'':isE(v)?v:IB(v)?(v?'TRUE':'FALSE'):String(+v.toPrecision(15));
const B=(v)=>IB(v)||isE(v)?v:v===null?false:IN(v)?v!==0:(v=v.toUpperCase())==='TRUE'?true:v==='FALSE'?false:VAL;
const RK=(v)=>IN(v)?0:IS(v)?1:2;
const KY=(v,o)=>v===null?(RK(o)===1?[1,'']:[RK(o),0]):RK(v)===1?[1,v.toLowerCase()]:[RK(v),+v];
const C=(a,b)=>{const A=KY(a,b),B=KY(b,a);
return A[0]-B[0]||(A[1]<B[1]?-1:A[1]>B[1]?1:0);};
const F=(x)=>isFinite(x)?x:NUM;
const WN=(g)=>{const v=N(g());if(isE(v))throw v;return M.trunc(v);};
const CS=([,w,x,y,z])=>{const out=[];for(let r=x;r<=z;r++)for(let c=w;c<=y;c++)out.push(val(c,r));return out;};
const EA=(a,f)=>{for(const g of a)for(const v of g.q?CS(g.q):[g()])f(v,g);};
const NS=(args)=>{const out=[];
EA(args,(v,g)=>{if(!g.q)v=N(v);if(isE(v))throw v;if(IN(v))out.push(v);});
return out;};
// Errors inside a function are thrown, caught here.
const FN=(nm,args)=>{const f=FNS[nm];if(!f)return NAM;const L=LIM[nm];
if(L&&(args.length<L[0]||args.length>L[1]))return VAL;
try{return f(args);}catch(e){if(isE(e))return e;throw e;}};
function bin(op,a,b){
if(op==='&'){const s=T(a);if(isE(s))return s;const t=T(b);return isE(t)?t:s+t;}
if(!'+-*/^'.includes(op)){if(isE(a))return a;if(isE(b))return b;const o=C(a,b);
return{'=':o===0,'<>':o!==0,'<':o<0,'>':o>0,'<=':o<=0,'>=':o>=0}[op];}
const x=N(a);if(isE(x))return x;const y=N(b);if(isE(y))return y;
if(op==='^'){if(x===0&&y<=0)return y===0?NUM:DIV;
const p=M.pow(x,y);return isNaN(p)?NUM:F(p);}
return op==='/'&&y===0?DIV:F(op==='+'?x+y:op==='-'?x-y:op==='*'?x*y:x/y);}
// Lookup: 0 first equal, 1 last <=, -1 mirrored.
const LK=(v,list,t)=>{let f=-1;
for(const[k,x]of list.entries()){
if(x===null||isE(x)||RK(x)!==RK(v))continue;const o=C(x,v);
if(t===0){if(o===0)return k;}else if(t===1?o<=0:o>=0)f=k;else break;}
return f;};
// Dates: 61 = 1 Mar 1900; 25569 = 1 Jan 1970.
function part(a,k){const n=N(a[0]());if(isE(n))return n;const s=M.floor(n);
if(s<61||s>2958465)return NUM;const d=new Date((s-25569)*864e5);
return[d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()][k];}
function side(a,left){const t=T(a[0]());if(isE(t))return t;
const n=a.length===2?WN(a[1]):1;if(n<0)return VAL;
return left?t.slice(0,n):n===0?'':t.slice(-n);}
const LIM={IF:'23',VLOOKUP:'34',INDEX:'23',MATCH:'23',LEFT:'12',RIGHT:'12',LEN:'11',DATE:'33',YEAR:'11',MONTH:'11',DAY:'11'};
const AG=(g)=>(a)=>g(NS(a));
const LKUP=(a,m)=>{const v=a[0]();if(isE(v))throw v;if(v===null)throw NA;
const q=a[1].q;if(!q)return VAL;const[,c1,r1,c2,r2]=q;
if(m){const t=a.length===3?M.sign(WN(a[2])):1;
if(r1!==r2&&c1!==c2)return NA;
const k=LK(v,CS(q),t);return k<0?NA:k+1;}
const col=WN(a[2]);
const ap=a.length===4?B(a[3]()):true;if(isE(ap))return ap;
if(col<1)return VAL;if(col>c2-c1+1)return REF;
const k=LK(v,CS(['g',c1,r1,c1,r2]),ap?1:0);
return k<0?NA:val(c1+col-1,r1+k);};
const FNS={
SUM:AG((x)=>F(x.reduce((s,y)=>s+y,0))),
AVERAGE:AG((x)=>x.length===0?DIV:F(x.reduce((s,y)=>s+y,0)/x.length)),
MIN:AG((x)=>x.length===0?0:M.min(...x)),
MAX:AG((x)=>x.length===0?0:M.max(...x)),
COUNT:(a)=>{let n=0;
EA(a,(v,g)=>{if(IN(v)||(!g.q&&(IB(v)||(IS(v)&&!isE(N(v))))))n++;});
return n;},
IF:(a)=>{const c=B(a[0]());
return isE(c)?c:c?a[1]():a.length===3?a[2]():false;},
CONCAT:(a)=>{let s='';
EA(a,(v)=>{const t=T(v);if(isE(t))throw t;s+=t;});
return s;},
VLOOKUP:(a)=>LKUP(a,0),
INDEX:(a)=>{const q=a[0].q;if(!q)return VAL;
const[,c1,r1,c2,r2]=q;let row=WN(a[1]),col=1;
if(a.length===3)col=WN(a[2]);
else if(r1===r2&&c2>c1){col=row;row=1;}
return row<1||col<1?VAL:row>r2-r1+1||col>c2-c1+1?REF:val(c1+col-1,r1+row-1);},
MATCH:(a)=>LKUP(a,1),
LEFT:(a)=>side(a,true),
RIGHT:(a)=>side(a,false),
LEN:(a)=>{const t=T(a[0]());return isE(t)?t:t.length;},
DATE:(a)=>{const[y,m,d]=a.map((g)=>WN(g));
if(y<1900||y>9999)return NUM;
const s=Date.UTC(y,m-1,d)/864e5+25569;
return s<61||s>2958465?NUM:s;},
YEAR:(a)=>part(a,0),
MONTH:(a)=>part(a,1),
DAY:(a)=>part(a,2)};
return[val,forms];}
const{MAKEFUN_INPUT_DIR:I='/input',MAKEFUN_OUTPUT_DIR:O='/output'}=process.env;
for(const id of fs.readdirSync(I)){
const[val,forms]=sheet(''+fs.readFileSync(I+'/'+id+'/workbook.txt'));let out='';
for(const[ref,c,r]of forms){const v=val(c,r);
out+=ref+'\t'+(isE(v)?v.e:typeof v==='boolean'?(v?'TRUE':'FALSE'):v===String(v)?JSON.stringify(v):String(v))+'\n';}
fs.mkdirSync(O+'/'+id,{recursive:true});
fs.writeFileSync(O+'/'+id+'/values.txt',out);}
