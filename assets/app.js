const $=i=>document.getElementById(i), hoy=new Date(), INICIO_DEF='2026-03-01';
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');

const AYUDA={
  n:'Nombre comercial de la cuenta o fondo tal como aparece en tu cartola.',
  serie:'Serie del fondo (ej. SERIE APV, SERIE C, SERIE WEB).',
  u:'Moneda de referencia: CLP o UF.',
  t:'Rentabilidad anual esperada en %. Usa coma (,) para los decimales (ej: 5,46). Si es 0, no estima ganancia nueva.',
  v:'Volatilidad anual en %. Usa coma (,) para los decimales (ej: 2,84).',
  min:'Plazo mínimo en días para rescatar sin restricción.',
  inicio:'Fecha en que partió la cuenta o inversión (ej. 2026-03-31).',
  inversionBruta:'Capital inicial aportado en CLP (sin contar intereses ni retiros).',
  ganado:'Intereses o ganancia acumulada en CLP.',
  retiros:'Monto total retirado o descontado en CLP (lo que te sacan).',
  cargoMensual:'Aporte (+) o descuento (-) mensual automático en CLP (ej. -5000 si te quitan $5.000/mes).',
  reajusteUF:'Indica si el saldo se reajusta por UF.',
  reajusteUFValor:'Monto de reajuste UF en curso en CLP.',
  regimen:'Régimen tributario del APV (A con bonificación fiscal hasta 15%; B con beneficio tributario).',
  perfil:'Perfil de inversionista mostrado en tu APV (ej. Decidido).',
  cuotas:'Cantidad de cuotas vigentes de tu cartola APV. Usa coma (,) para los decimales (ej: 16,7273).',
  valorCuota:'Valor cuota actual en CLP de tu cartola APV. Usa coma (,) para los decimales (ej: 3084,3224).',
  bonoFiscal:'Bonificación fiscal acumulada en CLP.',
  riesgo:'Nivel de riesgo del Fondo Mutuo: Bajo, Medio o Alto.',
  extra:'Nuevo monto de cuota automática (o aporte único) en CLP. Si es mayor a 0, reemplaza el cargo/aporte mensual en la simulación.',
  inf:'Inflación anual esperada en %. Usa coma (,) para los decimales (ej: 3,8).'
};
function ayuda(clave,titulo){avisar(titulo||'Ayuda del campo', AYUDA[clave]||'Completa según tu cartola.')}
function labelConAyuda(texto,clave){return `<span class="field-head"><span>${texto}</span><button type="button" class="q-help" title="${esc(AYUDA[clave]||'')}" onclick="event.preventDefault();event.stopPropagation();ayuda('${clave}','${esc(texto)}')">?</button></span>`}
function setSaveStatus(state,msg){const el=$('saveStatus');if(!el)return;el.className='save-box '+state;el.textContent=msg}

function parseNum(v,mode='auto'){
  if(typeof v==='number')return Number.isFinite(v)?v:0;
  let s=String(v??'').trim().replace(/\$/g,'').replace(/\s+/g,'');
  if(!s)return 0;
  const neg=s.startsWith('-')?'-':'';s=s.replace(/-/g,'');
  if(mode==='miles'){const d=s.split(',')[0].replace(/[^\d]/g,'');return d?Number(neg+d):0}
  if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
  else if((s.match(/\./g)||[]).length>1)s=s.replace(/\./g,'');
  const n=Number(neg+s);return Number.isFinite(n)?n:0;
}
function fmtInputNum(v,dec=0,mode='auto'){const raw=String(v??'').trim();if(raw==='')return'';const n=parseNum(v,mode);return Number.isFinite(n)?n.toLocaleString('es-CL',{maximumFractionDigits:dec}):''}
const clp=n=>'$'+Math.round(parseNum(n)).toLocaleString('es-CL');

function wireMilesInput(el,mode='miles',dec=0){
  if(!el||el.dataset.milesWired)return;el.dataset.milesWired='1';
  el.addEventListener('input',()=>{if(mode==='miles'){const c=el.value.replace(/[^\d,-]/g,'');if(c!==el.value)el.value=c}});
  el.addEventListener('focus',()=>{const n=parseNum(el.value,mode);el.value=n?String(n).replace('.',','):'';el.select()});
  el.addEventListener('blur',()=>{if(el.value.trim()==='')return;el.value=fmtInputNum(el.value,dec,mode)});
}
function wireMilesInputs(selector){document.querySelectorAll(selector).forEach(el=>wireMilesInput(el,el.dataset.mode||'miles',+(el.dataset.dec||0)))}

const DAP_TASAS_FECHA='27/12/2026';
const DAP_OFERTAS={
  CLP:[{dias:91,tasaPeriodo:1.1223,tasaMensual:.37},{dias:183,tasaPeriodo:2.318,tasaMensual:.38},{dias:365,tasaPeriodo:4.9883,tasaMensual:.41}],
  UF:[{dias:91,tasaPeriodo:.1769,tasaAnual:.7},{dias:183,tasaPeriodo:.2033,tasaAnual:.4},{dias:365,tasaPeriodo:.7097,tasaAnual:.7}]
};

// Todas las cuentas nuevas parten en 0 y con active: false por defecto
const base=()=>[
  ["Cuenta Premium","UF",0.82,0,0,"","A","",INICIO_DEF,0,0,true,0,0,0,"",0,0,0,false],
  ["Cuenta Platino","CLP",3.55,0,0,"","A","",INICIO_DEF,0,0,false,0,0,0,"",0,0,0,false],
  ["Depósito a plazo","CLP",4.5,0,91,"","A","",INICIO_DEF,0,0,false,0,0,0,"",0,0,0,false],
  ["Depósito a plazo UF","UF",0,0,91,"","A","",INICIO_DEF,0,0,true,0,0,0,"",0,0,0,false],
  ["APV Perfil A","CLP",0,0,0,"","A","SERIE APV",INICIO_DEF,0,0,false,0,0,0,"Decidido",0,0,0,false]
].map(([n,u,t,v,min,riesgo,regimen,serie,inicio,ganado,reajusteUFValor,reajusteUF,cuotas,valorCuota,inversionBruta,perfil,retiros,cargoMensual,bonoFiscal,active])=>({
  n,u,t,v,min,riesgo,regimen,serie,inicio,ganado,reajusteUFValor,reajusteUF,cuotas,valorCuota,inversionBruta,perfil,retiros,cargoMensual,bonoFiscal,active
}));

const STORAGE_KEY='bancoestado-data-v5';
const LEGACY_OWNER_KEY=`${STORAGE_KEY}-legacy-owner`;
const LOCAL_APP=['localhost','127.0.0.1'].includes(location.hostname);
const MAX_PDF_BYTES=3*1024*1024;
const SESSION_REFRESH_MS=25*60*1000;
let D={ver:5,prod:base(),reg:[]}, UF=0, UF_ORIGEN='API', destino=-1, modalResolver=null;
let supabaseClient=null, authenticatedUser=null, sessionUserId='', loadingUsers=new Map(), isAdmin=false;
let sessionRefreshPending=false,sessionRefreshTimer=null;
let cuentaEnEdicion='',registroDraft=null;
const seleccionados=new Set(), editando=new Set();
let estimacionesActuales=[], simulacionActual={dias:365,extra:0,men:false};
let puntosActivosGrafico=[], unidadActivaGrafico='CLP';
const PL=[[30,'30 días'],[91,'91 días'],[180,'180 días'],[183,'183 días'],[365,'365 días'],[730,'2 años'],[1825,'5 años'],[3650,'10 años'],[5475,'15 años']];
PL.forEach(([d,n])=>$('pl').add(new Option(n,d)));

const post=async(u,b)=>{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});const j=await r.json();if(!r.ok||j.error)throw Error(j.error||`HTTP ${r.status}`);return j};
async function guardar(){
  if(!authenticatedUser||!supabaseClient)return;
  const userId=authenticatedUser.id,snapshot=JSON.parse(JSON.stringify(D)),cacheKey=`${STORAGE_KEY}:${userId}`;
  setSaveStatus('saving','Sincronizando…');
  let cacheError='';
  try{localStorage.setItem(cacheKey,JSON.stringify(snapshot))}catch(e){cacheError=e.message}
  try{
    const{error}=await supabaseClient.from('user_data').upsert({user_id:userId,data:snapshot,updated_at:new Date().toISOString()},{onConflict:'user_id'});
    if(error)throw error;
    if(authenticatedUser?.id===userId)setSaveStatus(cacheError?'err':'',cacheError?'Sincronizado; no se pudo guardar copia local':'Sincronizado con tu cuenta');
  }catch(e){
    if(authenticatedUser?.id===userId)setSaveStatus('err',cacheError?`Error al sincronizar: ${e.message}`:`Sin conexión; guardado solo en este dispositivo. ${e.message}`);
  }
}

const norm=s=>String(s||'').trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function splitNombreSerie(nombre,serieExtra=''){const raw=String(nombre||'').trim().replace(/\s+/g,' ');if(raw.includes('|')){const[b,s]=raw.split('|');return{n:b.trim(),serie:(s||serieExtra||'').trim()}}return{n:raw,serie:String(serieExtra||'').trim()}}
function kindInfo(nombre){const s=String(nombre||'').toUpperCase();if(s.includes('FONDO MUTUO'))return['kind-fondo','Fondo Mutuo'];if(s.includes('APV'))return['kind-apv','APV'];if(s.includes('DEPÓSITO')||s.includes('DEPOSITO')||s.includes('DAP'))return['kind-dap','Depósito'];if(s.includes('PREMIUM'))return['kind-premium','Premium'];if(s.includes('PLATINO'))return['kind-platino','Platino'];return['kind-otra','Cuenta']}
const esFondoMutuo=n=>kindInfo(n)[1]==='Fondo Mutuo', esAPV=n=>kindInfo(n)[1]==='APV', esAhorro=p=>/PREMIUM|PLATINO/i.test(p.n);
function riesgoNivel(r){const s=String(r||'').trim().toLowerCase();if(['bajo','medio','alto'].includes(s))return s[0].toUpperCase()+s.slice(1);const n=+s;return n>=1&&n<=2?'Bajo':n>=3&&n<=5?'Medio':n>=6&&n<=7?'Alto':''}
const riesgoBadge=r=>{const l=riesgoNivel(r);return l?`<span class="pill-riesgo riesgo-${l.toLowerCase()}">Riesgo ${l}</span>`:''};
const claveProd=p=>{const{n,serie}=splitNombreSerie(p.n,p.serie);const r=esFondoMutuo(n)?norm(riesgoNivel(p.riesgo)||''):'';return`${norm(n)}||${norm(serie)}||${r}`};
const tituloCompleto=p=>{const{n,serie}=splitNombreSerie(p.n,p.serie);const r=esFondoMutuo(n)?riesgoNivel(p.riesgo):'';const b=serie?`${n} | ${serie}`:n;return r?`${b} (${r})`:b};
const existeProd=(n,serie,riesgo='',excepto=-1)=>{const r=esFondoMutuo(n)?norm(riesgoNivel(riesgo)||''):'';const k=`${norm(n)}||${norm(serie)}||${r}`;return D.prod.some((p,i)=>i!==excepto&&claveProd(p)===k)};
const nombreCorto=n=>{const p=String(n||'').trim().split(/\s+/);return p.length<=2?esc(n):`${esc(p.slice(0,2).join(' '))}<br>${esc(p.slice(2).join(' '))}`};

function normalizarDatos(){
  D.prod=(D.prod||[]).map(p=>{
    const{n,serie}=splitNombreSerie(p.n,p.serie);
    const u=(p.u||'CLP').toUpperCase();
    const reajusteUF=typeof p.reajusteUF==='boolean'?p.reajusteUF:(u==='UF'&&kindInfo(n)[1]!=='Platino');
    return{
      ...p,n,serie,u,
      active:typeof p.active==='boolean'?p.active:false,
      regimen:p.regimen||'A',perfil:p.perfil||(esAPV(n)?'Decidido':''),
      riesgo:riesgoNivel(p.riesgo)||'',inicio:p.inicio||INICIO_DEF,
      ganado:parseNum(p.ganado,'miles'),reajusteUFValor:parseNum(p.reajusteUFValor,'miles'),
      retiros:parseNum(p.retiros,'miles'),cargoMensual:parseNum(p.cargoMensual,'miles'),
      bonoFiscal:parseNum(p.bonoFiscal,'miles'),reajusteUF,
      cuotas:parseNum(p.cuotas,'decimal'),valorCuota:parseNum(p.valorCuota,'decimal'),
      inversionBruta:parseNum(p.inversionBruta,'miles')
    };
  });
  normalizarRegistros();
}
function normalizarRegistros(){
  const registros=Array.isArray(D.reg)?D.reg:[];
  const nombres=new Map(D.prod.map(p=>[tituloCompleto(p),p]));
  const previos=new Map(),gananciasMes=new Map();
  D.reg=registros.sort((a,b)=>String(a.f||'').localeCompare(String(b.f||''))).map(r=>{
    const c=String(r.c||''),p=nombres.get(c),prev=previos.get(c);
    const a=parseNum(r.a,'miles'),s=parseNum(r.s,'miles');
    const baseA=parseNum(r.baseA??prev?.baseA??p?.inversionBruta??0,'miles');
    const baseInteres=parseNum(r.baseInteres??prev?.baseInteres??p?.ganado??0,'decimal');
    const interesTotal=parseNum(r.interesTotal??(s-a),'decimal');
    const aporte=parseNum(r.aporte??Math.max(0,a-(prev?.a??baseA)),'decimal');
    const interes=parseNum(r.interes??(interesTotal-(prev?.interesTotal??baseInteres)),'decimal');
    const tipo=r.tipo||'legacy';
    const key=`${c}||${String(r.f||'').slice(0,7)}`;
    const ganadoMes=(gananciasMes.get(key)||0)+interes;
    gananciasMes.set(key,ganadoMes);
    const registro={...r,f:String(r.f||''),c,a,s,aporte,interes,interesTotal,ganadoMes,baseA,baseInteres,tipo};
    previos.set(c,registro);
    return registro;
  });
}

async function cargarRolAdmin(user){
  isAdmin=false;
  if(!supabaseClient||!user)return;
  try{
    const{data}=await supabaseClient.from('profiles').select('role').eq('user_id',user.id).maybeSingle();
    isAdmin=(data?.role==='admin')||(user.user_metadata?.role==='admin');
  }catch(_){isAdmin=false}
  const bn=$('btnNuevo'),bf=$('btnFolletosLote'),ch=$('cfgHint'),fh=$('folletoHint');
  if(bn)bn.style.display=isAdmin?'':'none';
  if(bf)bf.style.display=isAdmin?'':'none';
  if(ch)ch.textContent=isAdmin?'Perfil Admin: puedes agregar/editar el catálogo global y publicar fondos para todos los usuarios.':'Activa las cuentas que uses y completa tus datos (o carga el folleto PDF).';
  if(fh)fh.textContent=isAdmin?'Hasta 3 MB por PDF. Los fondos agregados se publicarán en el catálogo global.':'Hasta 3 MB por PDF para rellenar los datos de la cuenta.';
}
async function sincronizarCatalogoGlobal(){
  if(!supabaseClient)return;
  try{
    const{data,error}=await supabaseClient.from('catalog_accounts').select('account_key,payload');
    if(error||!Array.isArray(data)||!data.length)return;
    const mapa=new Map((D.prod||[]).map(p=>[claveProd(p),p]));
    for(const row of data){
      const item={...row.payload,active:false,inversionBruta:0,ganado:0,retiros:0,cargoMensual:0,bonoFiscal:0,reajusteUFValor:0,cuotas:0,valorCuota:0};
      const k=claveProd(item);
      if(!mapa.has(k))D.prod.push(item);
    }
  }catch(_){}
}
async function publicarCatalogoAdmin(item){
  if(!isAdmin||!supabaseClient)return;
  const clean={...item,active:false,inversionBruta:0,ganado:0,retiros:0,cargoMensual:0,bonoFiscal:0,reajusteUFValor:0,cuotas:0,valorCuota:0};
  try{
    await supabaseClient.from('catalog_accounts').upsert({account_key:claveProd(clean),payload:clean,updated_at:new Date().toISOString()},{onConflict:'account_key'});
  }catch(e){setSaveStatus('err',`No se pudo publicar en catálogo global: ${e.message}`)}
}
function toggleActiva(i){
  D.prod[i].active=!D.prod[i].active;
  cambio();
}

function abrirModal({titulo,msg,okText='Eliminar',cancelText='Cancelar',soloOk=false,info=false}){
  $('modalTitle').textContent=titulo;$('modalMsg').textContent=msg;$('modalOk').textContent=okText;
  $('modalOk').className=info?'b ok':'b danger';$('modalCancel').textContent=cancelText;
  $('modalCancel').style.display=soloOk?'none':'';$('modalCard').className=info?'modal-card info':'modal-card';
  $('confirmModal').classList.add('open');return new Promise(res=>{modalResolver=res});
}
const confirmar=(t,m)=>abrirModal({titulo:t,msg:m});
const avisar=(t,m)=>abrirModal({titulo:t,msg:m,okText:'Entendido',soloOk:true,info:true});
function cerrarModal(v){$('confirmModal').classList.remove('open');if(modalResolver){const r=modalResolver;modalResolver=null;r(v)}}
$('modalCancel').onclick=()=>cerrarModal(false);$('modalOk').onclick=()=>cerrarModal(true);
$('confirmModal').onclick=e=>{if(e.target===$('confirmModal'))cerrarModal(false)};

function pedirRiesgoLote(cantidad,sugerido='Medio'){
  $('riesgoModalMsg').textContent=`No se reconoció el riesgo en ${cantidad} folleto(s). Elige uno para esos fondos.`;
  $('riesgoBatchSelect').value=riesgoNivel(sugerido)||'Medio';
  $('riesgoModal').classList.add('open');
  return new Promise(res=>{
    const limpiar=val=>{$('riesgoModal').classList.remove('open');$('riesgoOk').onclick=null;$('riesgoCancel').onclick=null;res(val)};
    $('riesgoOk').onclick=()=>limpiar($('riesgoBatchSelect').value);
    $('riesgoCancel').onclick=()=>limpiar(null);
  });
}
$('riesgoModal').onclick=e=>{if(e.target===$('riesgoModal'))$('riesgoCancel').click()};

function fechaLocal(fecha=new Date()){return fecha.toLocaleDateString('sv')}
function sumarDias(fecha,dias){const d=new Date(`${fecha}T00:00:00`);d.setDate(d.getDate()+dias);return fechaLocal(d)}
function saldoConfigurado(p){
  const saldoCuotas=p.cuotas>0&&p.valorCuota>0?p.cuotas*p.valorCuota:0;
  return saldoCuotas||Math.max(0,p.inversionBruta+p.ganado+(p.reajusteUF?p.reajusteUFValor:0)-p.retiros);
}
function montoAmbasMonedas(valor){
  const uf=UF>0?`UF ${(valor/UF).toLocaleString('es-CL',{maximumFractionDigits:4})}`:'UF no disponible (API)';
  return`${clp(valor)} · ${uf}`;
}
function formatearMontoRegistro(valor,moneda){
  if(moneda==='UF')return UF>0?(valor/UF).toLocaleString('es-CL',{maximumFractionDigits:4}):'';
  return fmtInputNum(valor,0,'miles');
}
function valorRegistroEnCLP(valor,moneda){
  return parseNum(valor,moneda==='UF'?'decimal':'miles')*(moneda==='UF'?UF:1);
}
function registrosCuenta(nombre){return D.reg.filter(r=>r.c===nombre).sort((a,b)=>a.f.localeCompare(b.f))}
function ultimoRegistroCuenta(nombre,fecha){
  return registrosCuenta(nombre).filter(r=>r.f<=fecha).slice(-1)[0]||null;
}
function crearBorradorRegistro(nombre,fecha,moneda){
  const p=D.prod.find(x=>tituloCompleto(x)===nombre);
  const actual=D.reg.find(r=>r.c===nombre&&r.f===fecha);
  const previo=ultimoRegistroCuenta(nombre,fecha);
  const saldo=actual?.s??previo?.s??(p?saldoConfigurado(p):0);
  return{
    cuenta:nombre,fecha,moneda,
    aporte:actual?formatearMontoRegistro(actual.aporte,moneda):'',
    interes:actual?formatearMontoRegistro(actual.interes,moneda):'',
    saldo:formatearMontoRegistro(saldo,moneda)
  };
}
function capturarBorradorRegistro(){
  const form=$('cards').querySelector('[data-account-editor]');
  if(!form||form.dataset.accountEditor!==cuentaEnEdicion)return;
  registroDraft={
    cuenta:cuentaEnEdicion,fecha:$('rf').value,moneda:$('ru').value,
    aporte:form.querySelector('[data-entry-field="aporte"]').value,
    interes:form.querySelector('[data-entry-field="interes"]').value,
    saldo:form.querySelector('[data-entry-field="saldo"]').value
  };
}
function cambiarMonedaRegistro(){
  const moneda=$('ru').value;
  if(cuentaEnEdicion&&registroDraft&&registroDraft.moneda!==moneda){
    const anterior=registroDraft.moneda;
    if(UF<=0){$('ru').value=anterior;return avisar('UF no disponible','No se puede convertir el registro sin un valor UF actualizado.');}
    for(const campo of ['aporte','interes','saldo']){
      if(!registroDraft[campo].trim())continue;
      const clpAnterior=valorRegistroEnCLP(registroDraft[campo],anterior);
      const monto=moneda==='UF'?clpAnterior/UF:clpAnterior;
      registroDraft[campo]=formatearMontoRegistro(monto,moneda);
      const input=$('cards').querySelector(`[data-entry-field="${campo}"]`);
      if(input)input.value=registroDraft[campo];
    }
    registroDraft.moneda=moneda;
    historial();
  }
}
function abrirRegistroCuenta(indice){
  capturarBorradorRegistro();
  const producto=D.prod[indice];
  if(!producto?.active)return;
  const nombre=tituloCompleto(producto);
  if(cuentaEnEdicion===nombre){
    cuentaEnEdicion='';registroDraft=null;
  }else{
    cuentaEnEdicion=nombre;
    const ultimo=registrosCuenta(nombre).slice(-1)[0];
    $('rf').value=ultimo?sumarDias(ultimo.f,30):fechaLocal();
    registroDraft=crearBorradorRegistro(nombre,$('rf').value,$('ru').value);
  }
  historial();
}
function recalcularRegistrosCuenta(){
  D.reg.sort((a,b)=>a.f.localeCompare(b.f)||a.c.localeCompare(b.c));
  const previos=new Map(),gananciasMes=new Map();
  D.reg=D.reg.map(r=>{
    const prev=previos.get(r.c),p=D.prod.find(x=>tituloCompleto(x)===r.c);
    const baseA=parseNum(r.baseA??prev?.baseA??p?.inversionBruta??0,'miles');
    const baseInteres=parseNum(r.baseInteres??prev?.baseInteres??p?.ganado??0,'decimal');
    const aporte=parseNum(r.aporte,'decimal'),interes=parseNum(r.interes,'decimal');
    let a=parseNum(r.a,'miles'),interesTotal=parseNum(r.interesTotal??(r.s-r.a),'decimal');
    if(r.tipo==='config-base'||r.tipo==='config'){
      a=(prev?prev.a+baseA-prev.baseA:baseA)+aporte;
      interesTotal=(prev?prev.interesTotal+baseInteres-prev.baseInteres:baseInteres)+interes;
    }else if(r.tipo==='manual'){
      a=(prev?prev.a+baseA-prev.baseA:baseA)+aporte;
      interesTotal=(prev?prev.interesTotal+baseInteres-prev.baseInteres:baseInteres)+interes;
    }
    const key=`${r.c}||${r.f.slice(0,7)}`,ganadoMes=(gananciasMes.get(key)||0)+interes;
    gananciasMes.set(key,ganadoMes);
    const registro={...r,a,s:parseNum(r.s,'miles'),aporte,interes,interesTotal,ganadoMes,baseA,baseInteres};
    previos.set(r.c,registro);
    return registro;
  });
}
function registrarConfiguracion(i){
  const p=D.prod[i],c=tituloCompleto(p),f=fechaLocal(),actual=D.reg.find(r=>r.c===c&&r.f===f);
  const existeBase=D.reg.some(r=>r.c===c&&(r.configBase||r.tipo==='config-base'));
  const esBase=!!(actual?.configBase||actual?.tipo==='config-base'||!existeBase);
  const registro={
    f,c,a:0,s:saldoConfigurado(p),aporte:actual?.aporte||0,interes:actual?.interes||0,
    interesTotal:0,ganadoMes:0,baseA:p.inversionBruta,baseInteres:p.ganado,
    tipo:esBase?'config-base':'config',configBase:!!esBase
  };
  D.reg=D.reg.filter(r=>r.c!==c||r.f!==f);D.reg.push(registro);
  recalcularRegistrosCuenta();
}
function registrarCuenta(){
  const c=cuentaEnEdicion,f=$('rf').value,moneda=$('ru').value;
  const form=$('cards').querySelector('[data-account-editor]');
  if(!c||!form)return avisar('Selecciona una cuenta','Abre el formulario con el botón + de una cuenta activa.');
  if(!f)return avisar('Fecha requerida','Selecciona la fecha del registro.');
  capturarBorradorRegistro();
  if(moneda==='UF'&&UF<=0)return avisar('UF no disponible','No se puede convertir el registro sin un valor UF actualizado.');
  if(!registroDraft.saldo.trim())return avisar('Saldo requerido','Ingresa el total que aparece en BancoEstado para esta fecha.');
  const aporte=registroDraft.aporte.trim()?valorRegistroEnCLP(registroDraft.aporte,moneda):0;
  const interes=registroDraft.interes.trim()?valorRegistroEnCLP(registroDraft.interes,moneda):0;
  const saldo=valorRegistroEnCLP(registroDraft.saldo,moneda);
  if(aporte<0||saldo<0)return avisar('Valores inválidos','El aporte y el saldo deben ser iguales o mayores a cero.');
  const p=D.prod.find(x=>tituloCompleto(x)===c),actual=D.reg.find(r=>r.c===c&&r.f===f);
  if(!p?.active)return avisar('Cuenta desactivada','Solo puedes registrar cuentas activadas en Configuración.');
  const previo=registrosCuenta(c).filter(r=>r.f<f).slice(-1)[0];
  const base=actual&&(actual.tipo.startsWith('config')||actual.configBase)?actual:previo;
  const baseA=base?.baseA??p?.inversionBruta??0,baseInteres=base?.baseInteres??p?.ganado??0;
  const gananciaPreviaMes=D.reg.filter(r=>r.c===c&&r.f!==f&&r.f.slice(0,7)===f.slice(0,7)).reduce((total,r)=>total+r.interes,0);
  D.reg=D.reg.filter(r=>r.c!==c||r.f!==f);
  D.reg.push({
    f,c,a:0,s:saldo,aporte,interes,interesTotal:0,ganadoMes:gananciaPreviaMes+interes,
    baseA,baseInteres,tipo:'manual',configBase:!!actual?.configBase
  });
  recalcularRegistrosCuenta();
  guardar();
  cuentaEnEdicion='';registroDraft=null;
  pintar();
}
async function borrar(i){
  if(await confirmar('Borrar registro','¿Eliminar este registro?')){
    D.reg.splice(i,1);recalcularRegistrosCuenta();guardar();pintar();
  }
}
async function quitarProd(i){const p=D.prod[i];if(await confirmar('Quitar cuenta',`¿Quitar "${tituloCompleto(p)}"?`)){D.prod.splice(i,1);seleccionados.clear();editando.clear();cambio()}}
function actualizarBotonBulk(){const b=$('btnBulkDel');if(b){b.textContent=`Eliminar seleccionadas (${seleccionados.size})`;b.disabled=!seleccionados.size}}
function actualizarBotonBulk(){
  const b=$('btnBulkDel');
  const a=$('btnBulkAct');
  if(b){b.textContent=`Eliminar seleccionadas (${seleccionados.size})`;b.disabled=!seleccionados.size}
  if(a){a.textContent=`Activar seleccionadas (${seleccionados.size})`;a.disabled=!seleccionados.size}
}
function activarSeleccionadas(){
  const idxs=[...seleccionados];
  if(!idxs.length)return;
  idxs.forEach(i=>{if(D.prod[i])D.prod[i].active=true});
  cambio();
}
function indicesVisiblesCfg(){const q=norm($('cfgQ')?.value||''),tipo=$('cfgTipo')?.value||'Todos';return D.prod.map((p,i)=>({p,i})).filter(({p})=>(!q||norm(`${tituloCompleto(p)} ${p.riesgo||''}`).includes(q))&&(tipo==='Todos'||kindInfo(p.n)[1]===tipo)).map(x=>x.i)}
function toggleVisibles(){const vis=indicesVisiblesCfg();if(!vis.length)return;const all=vis.every(i=>seleccionados.has(i));vis.forEach(i=>all?seleccionados.delete(i):seleccionados.add(i));productos()}
async function eliminarSeleccionadas(){const idxs=[...seleccionados].sort((a,b)=>b-a);if(!idxs.length)return;if(await confirmar('Eliminar seleccionadas',`¿Eliminar ${idxs.length} cuenta(s)?`)){idxs.forEach(i=>D.prod.splice(i,1));seleccionados.clear();editando.clear();cambio()}}

const TIP={
'Inversión bruta':'Plata que tú pusiste, sin intereses.','Intereses':'Ganancia registrada a la fecha.','Reajuste UF':'Lo que subió tu saldo porque subió la UF.','Retiros/cargos':'Plata que salió de la cuenta.','Valor cuotas':'Número de cuotas por valor cuota.','Saldo hoy':'Lo que ya tienes en esta cuenta.','Cuota mensual':'Monto automático cada día 1, desde el próximo mes.','N° de cuotas futuras':'Cuántos días 1 caen dentro del plazo.','Total estimado':'Saldo hoy más aportes y ganancia al final del plazo.','Ganancia futura':'Total estimado menos saldo hoy y aportes nuevos.','Escenario adverso':'Total si el fondo rinde 2 desviaciones bajo lo esperado. No es un mínimo garantizado.','En pesos de hoy':'Total descontando la inflación: su poder de compra actual.','Total en UF':'Total dividido por la UF proyectada al final del plazo.','Bonificación APV (A)':'15% de lo aportado cada año calendario, tope 6 UTM.'};
const q=(k,t)=>`<button type="button" class="q-help" title="${esc(t)}" onclick="avisar('${esc(k)}','${esc(t)}')">?</button>`;
const fila=(k,v,c)=>`<p><span>${k}${TIP[k]?q(k,TIP[k]):''}</span><b class="${c||''}">${v}</b></p>`;
const filaSimple=(k,v,c)=>`<p><span>${k}</span><b class="${c||''}">${v}</b></p>`;
function barras(e,color){if(!e.length)return'<p><span>Sin datos todavía.</span></p>';const max=Math.max(...e.map(x=>x[1]));return`<svg viewBox="0 0 360 140" width="100%">${e.map(([m,v],i)=>{const h=v/max*90,x=i*30+3;return`<rect x="${x}" y="${115-h}" width="22" height="${h}" rx="3" fill="${color}"/><text x="${x+11}" y="${110-h}" font-size="8" text-anchor="middle">${clp(v)}</text><text x="${x+11}" y="130" font-size="8" text-anchor="middle">${m.slice(5)}/${m.slice(2,4)}</text>`}).join('')}</svg>`}

function graficoSerie(datos,{riesgo=true,unidad='CLP'}={}){
  if(!datos.length)return'<p class="hint">Sin datos para graficar.</p>';
  puntosActivosGrafico=datos;unidadActivaGrafico=unidad;
  const W=760,H=220,L=74,R=18,T=16,B=32,plotW=W-L-R,plotH=H-T-B;
  const valores=datos.flatMap(x=>riesgo?[x.base,x.riesgo]:[x.base]).filter(Number.isFinite);
  let min=Math.min(0,...valores),max=Math.max(1,...valores);
  if(max===min)max=min+1;
  const x=i=>L+(datos.length===1?plotW/2:i*plotW/(datos.length-1));
  const y=v=>T+(max-v)/(max-min)*plotH;
  const linea=key=>datos.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  const fmt=v=>unidad==='UF'?`UF ${v.toLocaleString('es-CL',{maximumFractionDigits:1})}`:Math.abs(v)>=1e6?`$${(v/1e6).toLocaleString('es-CL',{maximumFractionDigits:1})}M`:Math.abs(v)>=1e3?`$${(v/1e3).toLocaleString('es-CL',{maximumFractionDigits:0})} mil`:clp(v);
  const ticks=[0,1,2,3].map(i=>{const v=min+(max-min)*i/3,yy=y(v);return`<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" stroke="#eee5dc"/><text x="${L-8}" y="${yy+4}" text-anchor="end" fill="#636b73" font-size="10">${esc(fmt(v))}</text>`}).join('');
  const labels=datos.map((p,i)=>p.tick?`<text x="${x(i)}" y="${H-8}" text-anchor="middle" fill="#636b73" font-size="9">${esc(p.label)}</text>`:'').join('');
  const puntosBase=datos.map((p,i)=>`<circle class="pt-base" data-pt-idx="${i}" cx="${x(i)}" cy="${y(p.base)}" r="4.5" fill="#0e7a4b" tabindex="0"><title>${esc(p.date||p.label)} (clic para detalle)</title></circle>`).join('');
  const puntosRiesgo=riesgo?datos.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.riesgo)}" r="3.5" fill="#ff9b52"></circle>`).join(''):'';
  return`<div class="chart-wrap"><svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico interactivo">${ticks}${labels}${riesgo?`<path d="${linea('riesgo')}" fill="none" stroke="#ff9b52" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round"/>`:''}<path d="${linea('base')}" fill="none" stroke="#0e7a4b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${puntosRiesgo}${puntosBase}</svg><div class="chart-legend"><span><i class="legend-dot"></i>${riesgo?'Escenario base (clic en punto verde)':'Saldo proyectado (clic en punto verde)'}</span>${riesgo?'<span><i class="legend-dot risk"></i>Escenario adverso</span>':''}</div></div>`;
}
function abrirPunto(idx){
  const p=puntosActivosGrafico[idx];if(!p)return;
  const fmt=v=>unidadActivaGrafico==='UF'?`UF ${Number(v||0).toLocaleString('es-CL',{maximumFractionDigits:4})}`:clp(v||0);
  $('pointTitle').textContent='Detalle del punto';
  $('pointDate').textContent=`Fecha: ${p.date||p.label}`;
  $('pointRows').innerHTML=filaSimple('Total estimado',fmt(p.base),'pos')+filaSimple('Aportes acumulados',fmt(p.aportes))+filaSimple('Ganancia estimada',fmt(p.ganancia),p.ganancia<0?'neg':'pos')+(p.riesgo!==undefined?filaSimple('Escenario adverso',fmt(p.riesgo)):'');
  $('pointModal').classList.add('open');
}
function cerrarPunto(){$('pointModal').classList.remove('open')}
document.addEventListener('click',e=>{
  const pt=e.target.closest('circle.pt-base[data-pt-idx]');
  if(pt){e.stopPropagation();abrirPunto(+pt.dataset.ptIdx);return}
  if(e.target===$('pointModal'))cerrarPunto();
});

function plazosGrafico(dias){
  if(dias<=30)return Array.from({length:dias+1},(_,dia)=>dia);
  const intervalo=dias<=365?30.4375:365.25,plazos=[0];
  for(let d=intervalo;d<dias;d+=intervalo)plazos.push(Math.round(d));
  if(plazos[plazos.length-1]!==dias)plazos.push(dias);
  return[...new Set(plazos)];
}
function serieProyectada(p,dias,extra,men){
  const actual=calc(p,extra,dias,men),volatilidad=parseNum(p.v,'decimal')/Math.sqrt(Math.max(dias/365,1/12));
  const tasa=parseNum(p.t,'decimal'),adversa=tasa-2*volatilidad;
  const unico=men?0:extra,cuota=men&&extra>0?extra:parseNum(p.cargoMensual,'miles');
  return plazosGrafico(dias).map(plazo=>{
    const fecha=new Date(hoy);fecha.setDate(fecha.getDate()+plazo);
    const base=proyectar(p,actual.capital,unico,cuota,plazo,tasa);
    const riesgo=proyectar(p,actual.capital,unico,cuota,plazo,adversa);
    const aportes=actual.capital+unico+cuota*fechasCuota(fecha).length;
    const anio=fecha.getFullYear()-hoy.getFullYear();
    const tick=dias<=30?plazo%10===0||plazo===dias:dias<=365?true:anio===0||plazo===dias||dias<=3650||anio%10===0;
    return{label:dias<=30?`Día ${plazo}`:dias<=365?fecha.toLocaleDateString('es-CL',{month:'short'}):String(fecha.getFullYear()),date:fecha.toLocaleDateString('es-CL'),plazo,tick,base,riesgo,aportes,ganancia:base-aportes,gananciaRiesgo:riesgo-aportes};
  });
}

function resumenCuenta(p,fecha){
  const c=tituloCompleto(p),historia=registrosCuenta(c),ultimo=historia.filter(r=>r.f<=fecha).slice(-1)[0];
  const registroDia=historia.find(r=>r.f===fecha);
  const mes=fecha.slice(0,7);
  const ganadoMes=historia.filter(r=>r.f<=fecha&&r.f.slice(0,7)===mes).reduce((total,r)=>total+r.interes,0);
  return{
    aporte:registroDia?.aporte||0,aporteTotal:ultimo?.a??p.inversionBruta,
    interes:registroDia?.interes||0,interesTotal:ultimo?.interesTotal??p.ganado,
    ganadoMes,totalMes:ultimo?.s??saldoConfigurado(p)
  };
}
function htmlEditorCuenta(p){
  const c=tituloCompleto(p),draft=registroDraft&&registroDraft.cuenta===c?registroDraft:crearBorradorRegistro(c,$('rf').value,$('ru').value);
  const moneda=$('ru').value,modo=moneda==='UF'?'decimal':'miles',dec=moneda==='UF'?4:0;
  return`<div class="account-entry-form" data-account-editor="${esc(c)}">
    <label class="field">Aportado nuevo (<span class="account-entry-unit">${moneda}</span>)
      <input type="text" inputmode="${moneda==='UF'?'decimal':'numeric'}" class="account-entry-input" data-mode="${modo}" data-dec="${dec}" data-entry-field="aporte" value="${esc(draft.aporte)}" placeholder="0">
    </label>
    <label class="field">Interés ganado (<span class="account-entry-unit">${moneda}</span>)
      <input type="text" inputmode="${moneda==='UF'?'decimal':'numeric'}" class="account-entry-input" data-mode="${modo}" data-dec="${dec}" data-entry-field="interes" value="${esc(draft.interes)}" placeholder="0">
    </label>
    <label class="field">Total de este mes según BancoEstado (<span class="account-entry-unit">${moneda}</span>)
      <input type="text" inputmode="${moneda==='UF'?'decimal':'numeric'}" class="account-entry-input" data-mode="${modo}" data-dec="${dec}" data-entry-field="saldo" value="${esc(draft.saldo)}" placeholder="Saldo de la cartola" required>
    </label>
    <small class="hint">Anota el valor de tu cartola; no se estima automáticamente.</small>
  </div>`;
}
function historial(){
  capturarBorradorRegistro();
  const fecha=$('rf').value||fechaLocal(),activos=D.prod.filter(p=>p.active),nombres=new Set(activos.map(tituloCompleto));
  const grupos=['Cuentas','Fondos mutuos','Depósitos a plazo','APV'];
  const tarjetas=D.prod.map((p,i)=>({p,i})).filter(({p})=>p.active).map(({p,i})=>{
    const c=tituloCompleto(p),[,tipo]=kindInfo(c),grupo=tipo==='Fondo Mutuo'?'Fondos mutuos':tipo==='Depósito'?'Depósitos a plazo':tipo==='APV'?'APV':'Cuentas';
    const resumen=resumenCuenta(p,fecha),abierto=cuentaEnEdicion===c;
    const filas=[
      ['Aportado',resumen.aporte],['Total aportado',resumen.aporteTotal],
      ['Intereses',resumen.interes],['Total de interés',resumen.interesTotal],
      ['Ganado este mes',resumen.ganadoMes],['Total de este mes',resumen.totalMes]
    ].map(([label,valor])=>filaSimple(label,montoAmbasMonedas(valor))).join('');
    return{grupo,html:`<div class="c account-summary ${kindInfo(c)[0]}"><div class="card-title"><h3>${nombreCorto(c)}</h3><button class="b sec sm account-add" type="button" aria-label="${abierto?'Cerrar':'Agregar registro a'} ${esc(c)}" aria-expanded="${abierto}" onclick="abrirRegistroCuenta(${i})">${abierto?'−':'+'}</button></div><div class="account-metrics">${filas}</div>${abierto?htmlEditorCuenta(p):''}</div>`};
  });
  $('cards').innerHTML=tarjetas.length?grupos.map(g=>{
    const items=tarjetas.filter(x=>x.grupo===g);
    return items.length?`<section class="account-group"><h3>${g}</h3><div class="g">${items.map(x=>x.html).join('')}</div></section>`:'';
  }).join(''):'<p class="hint">No tienes cuentas activadas. Activa una en Configuración para registrarla aquí.</p>';
  $('saveAccountRecord').disabled=!cuentaEnEdicion;
  const filas=D.reg.map((r,i)=>({r,i})).filter(({r})=>nombres.has(r.c)).map(({r,i})=>
    `<tr><td>${esc(r.f)}</td><td>${esc(r.c)}</td><td>${montoAmbasMonedas(r.aporte)}</td><td>${montoAmbasMonedas(r.a)}</td><td>${montoAmbasMonedas(r.interes)}</td><td>${montoAmbasMonedas(r.interesTotal)}</td><td>${montoAmbasMonedas(r.ganadoMes)}</td><td>${montoAmbasMonedas(r.s)}</td><td class="no"><button class="b danger sm" onclick="borrar(${i})">Borrar</button></td></tr>`
  );
  $('hist').innerHTML='<tr><th>Fecha</th><th>Cuenta</th><th>Aportado</th><th>Total aportado</th><th>Intereses</th><th>Total interés</th><th>Ganado este mes</th><th>Total de este mes</th><th class="no"></th></tr>'+filas.join('');
  $('tc').innerHTML=['Todas',...activos.map(tituloCompleto)].map(c=>`<option>${esc(c)}</option>`).join('');
  dibujarCrecimientoCuentas(nombres);
}
function dibujarCrecimientoCuentas(nombres){
  const destino=$('accountGrowthChart'),fechas=new Map();
  D.reg.filter(r=>nombres.has(r.c)).forEach(r=>{
    if(!fechas.has(r.f))fechas.set(r.f,[]);
    fechas.get(r.f).push(r);
  });
  if(!fechas.size){
    destino.innerHTML='<h3>Aportes y ganancias registradas</h3><p class="hint">Al guardar el primer registro desde Configuración o Mis cuentas, aparecerán aquí las fechas y montos reportados.</p>';
    return;
  }
  const saldos=new Map(),datos=[...fechas.keys()].sort().map(fecha=>{
    fechas.get(fecha).forEach(r=>saldos.set(r.c,{aporte:r.a,interes:r.interesTotal}));
    return{fecha,aporte:[...saldos.values()].reduce((total,r)=>total+r.aporte,0),interes:[...saldos.values()].reduce((total,r)=>total+r.interes,0)};
  });
  const W=Math.max(800,datos.length*76+172),H=250,L=86,R=86,T=18,B=42,plotW=W-L-R,plotH=H-T-B;
  const escala=key=>{
    const valores=datos.map(r=>r[key]),min=Math.min(0,...valores),max=Math.max(1,...valores);
    return{min,max:max===min?min+1:max};
  };
  const escalas={aporte:escala('aporte'),interes:escala('interes')};
  const x=i=>L+(datos.length===1?plotW/2:i*plotW/(datos.length-1));
  const y=(valor,key)=>T+(escalas[key].max-valor)/(escalas[key].max-escalas[key].min)*plotH;
  const linea=key=>datos.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(p[key],key).toFixed(1)}`).join(' ');
  const ticks=[0,1,2,3].map(i=>{
    const aporte=escalas.aporte.min+(escalas.aporte.max-escalas.aporte.min)*i/3;
    const interes=escalas.interes.min+(escalas.interes.max-escalas.interes.min)*i/3,yy=y(aporte,'aporte');
    return`<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" stroke="#eee5dc"/><text x="${L-8}" y="${yy+4}" text-anchor="end" fill="#636b73" font-size="10">${esc(clp(aporte))}</text><text x="${W-R+8}" y="${y(interes,'interes')+4}" text-anchor="start" fill="#636b73" font-size="10">${esc(clp(interes))}</text>`;
  }).join('');
  const etiquetas=datos.map((p,i)=>`<text x="${x(i)}" y="${H-10}" text-anchor="middle" fill="#636b73" font-size="10">${esc(p.fecha.slice(8,10)+'/'+p.fecha.slice(5,7)+'/'+p.fecha.slice(2,4))}</text>`).join('');
  const puntos=key=>datos.map((p,i)=>{
    const marcador=key==='aporte'?'<circle r="4" fill="#0e7a4b"/>':'<circle r="6" fill="#fff" stroke="#ff6600" stroke-width="2"/>';
    return`<g transform="translate(${x(i)} ${y(p[key],key)})">${marcador}<title>${esc(p.fecha)} · ${key==='aporte'?'Total aportado':'Ganancias registradas'}: ${esc(clp(p[key]))}</title></g>`;
  }).join('');
  destino.innerHTML=`<h3>Aportes y ganancias registradas</h3><p class="hint">Montos ingresados por ti desde BancoEstado; se muestran todas las fechas guardadas. Cada línea usa su propia escala en CLP (aporte a la izquierda, ganancias a la derecha).</p><div class="chart-wrap"><svg class="chart-svg account-growth-svg" style="width:${W}px;max-width:none" viewBox="0 0 ${W} ${H}" role="img" aria-label="Aportes acumulados y ganancias registradas por fecha">${ticks}<path d="${linea('interes')}" fill="none" stroke="#ff6600" stroke-width="3" stroke-linejoin="round"/>${puntos('interes')}<path d="${linea('aporte')}" fill="none" stroke="#0e7a4b" stroke-width="3" stroke-linejoin="round"/>${puntos('aporte')}${etiquetas}</svg><div class="chart-legend"><span><i class="legend-dot"></i>Total aportado · eje izquierdo</span><span><i class="legend-dot earnings"></i>Total de ganancias · eje derecho</span></div></div>`;
}

let UTM=0;
function fechasCuota(fin){const L=[];for(let d=new Date(hoy.getFullYear(),hoy.getMonth()+1,1);d<=fin;d=new Date(d.getFullYear(),d.getMonth()+1,1))L.push(d);return L}
function deposito(p,c,dias){
  if(c<=0)return c;
  if(dias<=0)return c;
  const moneda=p.u==='UF'?'UF':'CLP',ofertas=DAP_OFERTAS[moneda];
  const aplicarPeriodo=(monto,plazo)=>{
    const oferta=ofertas.find(item=>item.dias>=plazo)||ofertas[ofertas.length-1];
    const diasAplicados=Math.min(plazo,oferta.dias);
    const tasaPeriodo=moneda==='CLP'
      ?parseNum(p[`r${oferta.dias}`]??oferta.tasaPeriodo,'decimal')
      :oferta.tasaPeriodo;
    return monto*(1+tasaPeriodo*diasAplicados/oferta.dias/100);
  };
  if(moneda==='UF')return aplicarPeriodo(c,Math.min(dias,365));
  let saldo=c,restantes=dias;
  while(restantes>0){
    const oferta=ofertas.find(item=>item.dias<=restantes);
    if(!oferta){saldo=aplicarPeriodo(saldo,restantes);break}
    saldo=aplicarPeriodo(saldo,oferta.dias);
    restantes-=oferta.dias;
  }
  return saldo;
}
// Cálculo corregido para Premium (UF reajustable + interés real) y Platino (CLP nominal + corte 31/03)
function proyectar(p,inicial,unico,cuota,dias,tasa){
  const tipo=kindInfo(p.n)[1],inf=parseNum($('inf')?.value,'decimal')/100,r=Math.max(tasa/100,-.99);
  const t0=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()),fin=new Date(t0);fin.setDate(fin.getDate()+dias);
  if(tipo==='Depósito')return[{f:t0,c:inicial+unico},...fechasCuota(fin).map(f=>({f,c:cuota}))].reduce((a,x)=>a+deposito(p,x.c,Math.round((fin-x.f)/864e5)),0);
  const ev=fechasCuota(fin).map(f=>({f,c:cuota}));
  const esPremium=tipo==='Premium',esPlatino=tipo==='Platino';
  if(esPremium||esPlatino)for(let y=t0.getFullYear();y<=fin.getFullYear();y++){const f=new Date(y,2,31);if(f>t0&&f<=fin)ev.push({f,c:0,abono:true})}
  ev.push({f:fin,c:0});ev.sort((a,b)=>a.f-b.f);
  let saldo=inicial+unico,interes=0,ant=t0;
  for(const e of ev){
    const a=(e.f-ant)/31536e6;ant=e.f;
    if(esPremium){
      const k=(1+inf)**a;saldo*=k;interes+=saldo*r*a;
      if(e.abono){saldo+=interes;interes=0}
    }else if(esPlatino){
      interes+=saldo*r*a;
      if(e.abono){saldo+=interes;interes=0}
    }else{
      const k=p.u==='UF'?(1+inf):1;saldo*=((1+r)*k)**a;
    }
    saldo=Math.max(0,saldo+e.c);
  }
  return saldo+interes;
}
function calc(p,extra,dias,men){
  const n=k=>parseNum(p[k],'miles'),cuotas=fechasCuota(new Date(hoy.getTime()+dias*864e5));
  const cartola=p.cuotas>0&&p.valorCuota>0?p.cuotas*p.valorCuota:0;
  const capital=cartola||Math.max(0,n('inversionBruta')+n('ganado')+(p.reajusteUF?n('reajusteUFValor'):0)-n('retiros'));
  const cuota=men&&extra>0?extra:n('cargoMensual'),unico=men?0:extra;
  const t=parseNum(p.t,'decimal'),s=parseNum(p.v,'decimal')/Math.sqrt(Math.max(dias/365,1/12));
  const aportes=unico+cuota*cuotas.length;
  const total=proyectar(p,capital,unico,cuota,dias,t),malo=proyectar(p,capital,unico,cuota,dias,t-2*s);
  const nu=men?0:extra,nc=men?extra:0,puesto=nu+nc*cuotas.length;
  const gn=proyectar(p,0,nu,nc,dias,t)-puesto,gm=proyectar(p,0,nu,nc,dias,t-2*s)-puesto;
  let bono=0;
  if(esAPV(p.n)&&(p.regimen||'A')==='A'){const y={};const ini=new Date((p.inicio||INICIO_DEF)+'T00:00:00').getFullYear();y[ini]=n('inversionBruta');y[hoy.getFullYear()]=(y[hoy.getFullYear()]||0)+unico;cuotas.forEach(f=>y[f.getFullYear()]=(y[f.getFullYear()]||0)+Math.max(0,cuota));bono=Object.values(y).reduce((a,v)=>a+Math.min(.15*v,6*UTM),0)}
  return{capital,cuota,nCuotas:cuotas.length,total,malo,ganancia:total-capital-aportes,gn,gm,score:gn+gm,bono};
}
function simular(){
  const m=parseNum($('m').value,'miles'),d=+$('pl').value,men=$('modo').value=='m';
  const bus=norm($('estQ')?.value||''),tipo=$('estTipo')?.value||'Todos',orden=$('estOrden')?.value||'recomendado';
  const L=D.prod.filter(p=>p.active&&!esAPV(p.n)&&(!bus||norm(`${tituloCompleto(p)} ${p.riesgo||''}`).includes(bus))&&(tipo==='Todos'||kindInfo(p.n)[1]===tipo))
    .map(p=>{const esDeposito=kindInfo(p.n)[1]==='Depósito',sinTasa=!esDeposito&&parseNum(p.t,'decimal')===0;return{p,sinTasa,ok:(!sinTasa&&d>=parseNum(p.min,'miles')&&d>=parseNum(p.rec,'miles')),...calc(p,m,d,men)}})
    .sort((a,b)=>{
      if(orden==='nombre')return tituloCompleto(a.p).localeCompare(tituloCompleto(b.p),'es');
      if(orden==='ganancia')return(b.ganancia-a.ganancia)||(b.ok-a.ok);
      if(orden==='saldo')return(b.capital-a.capital)||(b.ok-a.ok);
      if(orden==='riesgo'){const nivel=p=>({bajo:1,medio:2,alto:3}[norm(riesgoNivel(p.riesgo))]??10+parseNum(p.v,'decimal'));return(nivel(a.p)-nivel(b.p))||(b.ok-a.ok)}
      return(b.ok-a.ok)||(b.score-a.score)||(ratioRetornoVolatilidad(b.p)-ratioRetornoVolatilidad(a.p))||(parseNum(a.p.v,'decimal')-parseNum(b.p.v,'decimal'));
    });
  estimacionesActuales=L;simulacionActual={dias:d,extra:m,men};
  const principal=L[0];
  $('estGrafico').innerHTML=principal?`<section class="estimate-chart"><h3>Evolución estimada · ${esc(tituloCompleto(principal.p))}</h3>${graficoSerie(serieProyectada(principal.p,d,m,men))}<p class="hint">Haz clic en cualquier punto verde para ver fecha, total estimado y desglose.</p></section>`:'';
  $('res').innerHTML=L.length?L.map((x,i)=>{const p=x.p,best=i===0&&x.ok&&m>0,[cls,lbl]=kindInfo(p.n),sin=x.sinTasa;return`<div class="c estimate-card ${cls} ${best?'mejor':''}" data-est-index="${i}" tabindex="0" role="button"><div class="card-title"><h3>${best?'★ Mejor: ':''}${nombreCorto(p.n)}</h3><span class="badge">${lbl}</span></div>${p.serie?`<span class="serie-tag">| ${esc(p.serie)}</span>`:''}${riesgoBadge(p.riesgo)}${filaSimple('Saldo hoy',clp(x.capital))}${filaSimple('Total estimado',clp(x.total))}${filaSimple('Ganancia futura',sin?'Sin tasa':clp(x.ganancia),x.ganancia<0?'neg':'pos')}${x.cuota?filaSimple('Aporte mensual',clp(x.cuota)):''}${x.bono?filaSimple('Bonificación APV (A)',clp(x.bono)):''}${sin?'<p class="neg">Falta ingresar rentabilidad.</p>':''}<p class="hint">Toca para ver evolución y escenarios</p></div>`}).join(''):'<p class="hint">No hay cuentas activas que coincidan con el filtro. Actívalas en Configuración.</p>';
  const aptas=L.filter(x=>x.ok);
  $('comparacion').innerHTML=aptas.length?`<div style="overflow-x:auto"><table><thead><tr><th>Alternativa</th><th>Renta. anual</th><th>Volatilidad</th><th>Riesgo</th><th>Ganancia base</th><th>Escenario -2σ</th></tr></thead><tbody>${aptas.map(x=>{const dap=kindInfo(x.p.n)[1]==='Depósito';return`<tr><td>${esc(tituloCompleto(x.p))}</td><td>${dap?'Tasa por plazo':fmtComparacionPct(x.p.t)}</td><td>${dap?'No aplica':fmtComparacionPct(x.p.v)}</td><td>${dap?'No aplica':esc(riesgoNivel(x.p.riesgo)||'Sin dato')}</td><td>${clp(x.gn)}</td><td>${clp(x.gm)}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="hint">No hay alternativas aptas.</p>';
  $('analisis').textContent=generarFeedbackCuantitativo(aptas,d,m,men);
}
function abrirDetalleEstimacion(indice){
  const x=estimacionesActuales[indice];if(!x)return;
  const p=x.p,[,tipo]=kindInfo(p.n),{dias,extra,men}=simulacionActual;
  $('detailTitle').textContent=tituloCompleto(p);
  $('detailSummary').textContent=`${tipo}${p.serie?` · ${p.serie}`:''} · Proyección a ${PL.find(([d])=>d===dias)?.[1]||`${dias} días`}`;
  $('detailChart').innerHTML=graficoSerie(serieProyectada(p,dias,extra,men));
  const kinf=(1+parseNum($('inf').value,'decimal')/100)**(dias/365);
  $('detailRows').innerHTML=`<div class="c"><h3>Saldo y resultado</h3>${fila('Saldo hoy',clp(x.capital))}${fila('Total estimado',clp(x.total))}${fila('Ganancia futura',x.sinTasa?'Sin tasa':clp(x.ganancia),x.ganancia<0?'neg':'pos')}${fila('Escenario adverso',clp(x.malo))}${fila('En pesos de hoy',clp(x.total/kinf))}${UF?fila('Total en UF','UF '+(x.total/(UF*kinf)).toLocaleString('es-CL',{maximumFractionDigits:2})):''}</div><div class="c"><h3>Supuestos</h3>${fila('Aporte mensual',clp(x.cuota))}${fila('Cuotas futuras',x.nCuotas)}${tipo==='Depósito'?detalleDAP(p,dias):fila('Rentabilidad anual',fmtComparacionPct(p.t))+fila('Volatilidad',fmtComparacionPct(p.v))+fila('Riesgo',riesgoNivel(p.riesgo)||'Sin dato')}${x.bono?fila('Bonificación APV (A)',clp(x.bono)):''}</div>`;
  $('estimateModal').classList.add('open');
}
function cerrarDetalle(){cerrarPunto();$('estimateModal').classList.remove('open')}
$('res').addEventListener('click',e=>{if(e.target.closest('button,a,input,select'))return;const card=e.target.closest('[data-est-index]');if(card)abrirDetalleEstimacion(+card.dataset.estIndex)});
$('res').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-est-index]')){e.preventDefault();abrirDetalleEstimacion(+e.target.dataset.estIndex)}});
$('estimateModal').addEventListener('click',e=>{if(e.target===$('estimateModal'))cerrarDetalle()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('pointModal').classList.contains('open'))cerrarPunto();else cerrarDetalle()}});

function fmtComparacionPct(v){return`${parseNum(v,'decimal').toLocaleString('es-CL',{minimumFractionDigits:2,maximumFractionDigits:2})}%`}
function ratioRetornoVolatilidad(p){return parseNum(p.t,'decimal')/Math.max(parseNum(p.v,'decimal'),0.5)}
function generarFeedbackCuantitativo(aptas,dias,extra,men){
  if(!aptas.length)return'No hay cuentas aptas activas para el plazo o filtro actual.';
  const top=aptas[0],p=top.p,ratio=ratioRetornoVolatilidad(p),aporteTotal=extra+(men?top.cuota*(dias/30.4375):0),pesoAporte=top.total>0?Math.round(aporteTotal/top.total*100):0,brecha=Math.max(0,top.gn-top.gm);
  return`Mejor puntaje cuantitativo: ${tituloCompleto(p)} (rentabilidad/volatilidad: ${ratio.toFixed(2)}). Aportes nuevos: ~${pesoAporte}% del total proyectado en ${dias} días. Brecha adversa: ${clp(brecha)}.`;
}

function toggleEdicion(i){
  if(editando.has(i)){
    editando.delete(i);registrarConfiguracion(i);guardar();productos();pintar();
  }else{editando.add(i);productos()}
}
function productos(){
  const vis=indicesVisiblesCfg();
  const N={n:['Nombre','text',0,'n'],serie:['Serie (va tras |)','text',0,'serie'],u:['Moneda (CLP o UF)','text',0,'u'],t:['% anual','decimal',2,'t'],v:['Volatilidad %','decimal',2,'v'],min:['Mínimo días','miles',0,'min'],inicio:['Fecha inicio','date',0,'inicio'],inversionBruta:['Inversión bruta','miles',0,'inversionBruta'],ganado:['Intereses ganados','miles',0,'ganado'],retiros:['Retiros / cargos','miles',0,'retiros'],cargoMensual:['Cargo/aporte mensual $','miles',0,'cargoMensual']};
  $('prod').innerHTML=vis.length?vis.map(i=>{
    const p=D.prod[i],[cls,lbl]=kindInfo(p.n),sel=seleccionados.has(i),edit=editando.has(i);
    const estadoBadge=p.active?'<span class="badge" style="background:var(--be-green-soft);color:var(--be-green)">Activa</span>':'<span class="pill-off">Desactivada</span>';
    if(!edit){
      const cuotas=p.cuotas>0&&p.valorCuota>0?p.cuotas*p.valorCuota:0;
      const saldo=cuotas||Math.max(0,parseNum(p.inversionBruta,'miles')+parseNum(p.ganado,'miles')+(p.reajusteUF?parseNum(p.reajusteUFValor,'miles'):0)-parseNum(p.retiros,'miles'));
      return`<div class="c compact-card ${cls} ${sel?'selected':''} ${p.active?'':'inactive'}" data-prod-idx="${i}"><div class="card-head-row"><label class="sel-check"><input type="checkbox" ${sel?'checked':''} onchange="toggleSel(${i},this.checked)"> Seleccionar</label><div class="card-badges">${estadoBadge}<span class="badge">${lbl}</span></div></div><div class="card-title"><h3>${nombreCorto(tituloCompleto(p))}</h3></div><div class="compact-summary">${fila('Saldo configurado',clp(saldo))}${fila('Moneda',esc(p.u||'CLP'))}${fila('Rentabilidad anual',fmtComparacionPct(p.t))}</div><div class="edit-actions"><button class="b ${p.active?'sec':'ok'} sm" onclick="toggleActiva(${i})">${p.active?'Desactivar':'Activar'}</button><button class="b sec sm" onclick="toggleEdicion(${i})">✎ Editar</button><button class="b sec sm" onclick="pedir(${i})">Folleto</button>${isAdmin?`<button class="b danger sm" onclick="quitarProd(${i})">Quitar</button>`:''}</div></div>`;
    }
    const riesgoHtml=esFondoMutuo(p.n)?`<label class="field">${labelConAyuda('Riesgo','riesgo')}<select onchange="editar(${i},'riesgo',this.value)"><option value="" ${!riesgoNivel(p.riesgo)?'selected':''}>Sin definir</option><option value="Bajo" ${riesgoNivel(p.riesgo)==='Bajo'?'selected':''}>Bajo</option><option value="Medio" ${riesgoNivel(p.riesgo)==='Medio'?'selected':''}>Medio</option><option value="Alto" ${riesgoNivel(p.riesgo)==='Alto'?'selected':''}>Alto</option></select></label>`:'';
    const fieldsHtml=Object.entries(N).map(([k,[label,kind,dec,ayudaKey]])=>{
      if(kindInfo(p.n)[1]==='Depósito'&&k==='t')return'';
      if(kind==='date')return`<label class="field">${labelConAyuda(label,ayudaKey)}<input type="date" value="${esc(p[k]||INICIO_DEF)}" onchange="editar(${i},'${k}',this.value)"></label>`;
      if(kind==='miles')return`<label class="field">${labelConAyuda(label,ayudaKey)}<input type="text" inputmode="numeric" class="num-miles" data-mode="miles" data-dec="0" value="${esc(fmtInputNum(p[k],0,'miles'))}" onchange="editar(${i},'${k}',this.value)"></label>`;
      if(kind==='decimal')return`<label class="field">${labelConAyuda(label,ayudaKey)}<input type="text" inputmode="decimal" class="num-miles" data-mode="decimal" data-dec="${dec}" value="${esc(fmtInputNum(p[k],dec,'decimal'))}" onchange="editar(${i},'${k}',this.value)"></label>`;
      return`<label class="field">${labelConAyuda(label,ayudaKey)}<input type="text" value="${esc(p[k]??'')}" ${!isAdmin&&(k==='n'||k==='serie')?'readonly':''} onchange="editar(${i},'${k}',this.value)"></label>`;
    }).join('');
    return`<div class="c edit-card ${cls} ${sel?'selected':''}" data-prod-idx="${i}"><div class="card-head-row"><label class="sel-check"><input type="checkbox" ${sel?'checked':''} onchange="toggleSel(${i},this.checked)"> Seleccionar</label><div class="card-badges">${estadoBadge}<span class="badge">${lbl}</span></div></div><div class="card-title"><h3>${nombreCorto(tituloCompleto(p))}</h3></div>${fieldsHtml}${riesgoHtml}<div class="card-actions"><button class="b ok sm" onclick="toggleEdicion(${i})">Listo</button><button class="b sec sm" onclick="pedir(${i})">Folleto</button>${isAdmin?`<button class="b sec sm" onclick="publicarCatalogoAdmin(D.prod[${i}]).then(()=>avisar('Publicado','Guardado en el catálogo global.'))">Publicar global</button>`:''}</div></div>`;
  }).join(''):'<p class="hint">No hay cuentas que coincidan con el filtro.</p>';
  document.querySelectorAll('#prod .num-miles').forEach(el=>wireMilesInput(el,el.dataset.mode||'miles',+(el.dataset.dec||0)));
  actualizarBotonBulk();
}
function editar(i,k,v){
  const cur=D.prod[i];
  if(k==='n'||k==='serie'){const raw=k==='n'?v:`${cur.n} | ${v}`;const{n,serie}=splitNombreSerie(raw,k==='serie'?v:cur.serie);if(!n)return;cur.n=n;cur.serie=serie}
  else if(k==='riesgo')cur.riesgo=riesgoNivel(v);
  else if(k==='u'){cur.u=v.toUpperCase();cur.reajusteUF=(cur.u==='UF'&&kindInfo(cur.n)[1]!=='Platino')}
  else if(k==='reajusteUF'){cur.reajusteUF=(v==='1'||v===true);if(!cur.reajusteUF)cur.reajusteUFValor=0}
  else if(k==='inicio')cur.inicio=v||INICIO_DEF;
  else if(['inversionBruta','ganado','retiros','cargoMensual','bonoFiscal','reajusteUFValor','min'].includes(k))cur[k]=parseNum(v,'miles');
  else cur[k]=parseNum(v,'decimal');
  cambio();
}
function nuevo(){
  if(!isAdmin)return avisar('Solo admin','Solo el administrador puede agregar cuentas al catálogo global.');
  let n='Cuenta nueva',k=2;while(existeProd(n,'',''))n=`Cuenta nueva ${k++}`;
  D.prod.push({n,serie:'',u:'CLP',t:0,v:0,min:0,riesgo:'',regimen:'A',perfil:'',inicio:INICIO_DEF,ganado:0,retiros:0,cargoMensual:0,bonoFiscal:0,reajusteUFValor:0,reajusteUF:false,cuotas:0,valorCuota:0,inversionBruta:0,active:false});
  editando.add(D.prod.length-1);cambio();
}
function pedir(i){destino=i;$('fo').multiple=(i<0);$('fo').value='';$('fo').click()}
function bonoAPVHasta(p,fecha,aporteMensual){
  if(UTM<=0)return null;
  const aportesPorAnio={};
  const inicio=new Date((p.inicio||INICIO_DEF)+'T00:00:00');
  if(inicio.getFullYear()===hoy.getFullYear())aportesPorAnio[hoy.getFullYear()]=parseNum(p.inversionBruta,'miles');
  fechasCuota(fecha).forEach(d=>{
    if(d<=fecha)aportesPorAnio[d.getFullYear()]=(aportesPorAnio[d.getFullYear()]||0)+Math.max(0,aporteMensual);
  });
  return Object.values(aportesPorAnio).reduce((suma,monto)=>suma+Math.min(monto*.15,6*UTM),0);
}
function ventanaAbonoAPV(fecha){
  const anio=fecha.getFullYear()+1;
  return`ago.–nov. ${anio} (estimado)`;
}
function apv(){
  const i=D.prod.findIndex(p=>esAPV(p.n));
  if(i<0)return $('apvBox').innerHTML='<p class="hint">No hay cuenta APV en el catálogo.</p>';
  const p=D.prod[i],N=k=>parseNum(p[k],'decimal');
  const cuotas=N('cuotas'),valorCuota=N('valorCuota'),cap=cuotas*valorCuota;
  const cuota=N('cargoMensual'),t=N('t'),H=+(window.apvH||5);
  const info=calc(p,0,H*365,false);
  const regimen=p.regimen||'A';
  const bono=regimen==='A'?info.bono:0;
  const puntos=serieProyectada(p,H*365,cuota,true);
  const filasProyeccion=puntos.map(punto=>{
    const fecha=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+punto.plazo);
    const bonificacion=regimen==='A'?bonoAPVHasta(p,fecha,cuota):null;
    return`<tr><td>${fecha.toLocaleDateString('es-CL')}</td><td>${clp(punto.aportes)}</td><td>${clp(punto.base)}</td><td>${clp(punto.ganancia)}</td><td>${bonificacion===null?'—':clp(bonificacion)}</td><td>${regimen==='A'?ventanaAbonoAPV(fecha):'No aplica'}</td></tr>`;
  }).join('');

  $('apvBox').innerHTML=`
    <div class="apv-hero">
      <strong>${clp(cap)}</strong>
      <span class="hint">saldo actual · ${p.active?'Activa':'Desactivada'} · Régimen ${esc(regimen)}</span>
      <div class="account-metrics" style="margin-top:8px">
        ${fila('Cuotas × valor cuota',`${cuotas.toLocaleString('es-CL',{maximumFractionDigits:4})} × ${clp(valorCuota)}`)}
        ${fila('Aporte mensual',clp(cuota))}
        ${fila('Rentabilidad anual',fmtComparacionPct(t))}
        ${regimen==='A'?fila('Bonificación APV (A)',UTM>0?clp(bono):'UTM no disponible','pos'):''}
        ${fila('Bonificación ya registrada',clp(N('bonoFiscal')))}
        ${regimen==='A'?fila('Abono estimado para aportes de este año',ventanaAbonoAPV(hoy)):''}
      </div>
    </div>
    <div class="toolbar" style="margin-top:14px">
      <label class="hint" style="display:flex;align-items:center;gap:6px;margin:0">
        Horizonte (años)
        <select id="apvHorizonte" onchange="window.apvH=+this.value;apv()">
          ${[1,3,5,10,15,20].map(a=>`<option value="${a}" ${H===a?'selected':''}>${a} años</option>`).join('')}
        </select>
      </label>
      <label class="hint" style="display:flex;align-items:center;gap:6px;margin:0">
        Régimen
        <select onchange="editar(${i},'regimen',this.value)">
          <option value="A" ${regimen==='A'?'selected':''}>A (Bonificación 15%)</option>
          <option value="B" ${regimen==='B'?'selected':''}>B (Tributario)</option>
        </select>
      </label>
    </div>
    <div class="apv-inputs g" style="margin-top:14px">
      <label class="c compact-card"><span class="field">${labelConAyuda('Cuotas','cuotas')}<input type="text" inputmode="decimal" class="num-miles" data-mode="decimal" data-dec="4" value="${esc(fmtInputNum(cuotas,4,'decimal'))}" onchange="editar(${i},'cuotas',this.value)"></span></label>
      <label class="c compact-card"><span class="field">${labelConAyuda('Valor cuota $','valorCuota')}<input type="text" inputmode="decimal" class="num-miles" data-mode="decimal" data-dec="4" value="${esc(fmtInputNum(valorCuota,4,'decimal'))}" onchange="editar(${i},'valorCuota',this.value)"></span></label>
      <label class="c compact-card"><span class="field">${labelConAyuda('Aporte mensual $','cargoMensual')}<input type="text" inputmode="miles" class="num-miles" data-mode="miles" data-dec="0" value="${esc(fmtInputNum(cuota,0,'miles'))}" onchange="editar(${i},'cargoMensual',this.value)"></span></label>
      <label class="c compact-card"><span class="field">${labelConAyuda('% anual','t')}<input type="text" inputmode="decimal" class="num-miles" data-mode="decimal" data-dec="2" value="${esc(fmtInputNum(t,2,'decimal'))}" onchange="editar(${i},'t',this.value)"></span></label>
    </div>
    <h3 style="margin-top:16px">Evolución estimada</h3>
    ${graficoSerie(puntos)}
    <div class="apv-table-wrap">
      <h3>Detalle completo de montos proyectados</h3>
      <table>
        <thead><tr><th>Fecha</th><th>Capital + aportes</th><th>Saldo estimado</th><th>Ganancia estimada</th><th>Bonificación estatal estimada</th><th>Abono esperado</th></tr></thead>
        <tbody>${filasProyeccion}</tbody>
      </table>
    </div>
    <p class="hint">Estimación referencial para régimen A: 15% de los aportes, con tope de 6 UTM por año usando la UTM actual. La bonificación no está sumada al saldo del gráfico. Se estima el abono entre agosto y noviembre del año siguiente, pero no es una fecha oficial ni garantizada: Tesorería deposita a la institución dentro de 15 días desde que recibe la información del SII. No se verifican aquí otros límites o requisitos legales. <a href="https://www.spensiones.cl/portal/institucional/594/w3-article-6339.html" target="_blank" rel="noopener noreferrer">Ver procedimiento oficial</a>.</p>`;
  document.querySelectorAll('#apvBox .num-miles').forEach(el=>wireMilesInput(el,el.dataset.mode||'miles',+(el.dataset.dec||0)));
}
function detalleDAP(p,d){return fila('Modalidad',p.u==='UF'?'Plazo fijo':'Renovable')+fila('Actualización',DAP_TASAS_FECHA)}
function actualizarDAP(campo,valor){
  const actual={u:'CLP',monto:0,dias:91,tipo:'R',veces:3,...(D.dap||{})};
  const nuevo={...actual,[campo]:valor};
  if(campo==='u'&&nuevo.u==='UF'){nuevo.tipo='U';nuevo.veces=1}
  if(campo==='tipo'&&nuevo.tipo==='U')nuevo.veces=1;
  if(campo==='tipo'&&nuevo.tipo==='R'&&nuevo.veces<2)nuevo.veces=3;
  if(campo==='veces')nuevo.veces=Math.max(1,Math.min(12,parseNum(valor,'miles')||1));
  D.dap=nuevo;
  guardar();
  dap();
}
function dap(){
  const c={u:'CLP',monto:0,dias:91,tipo:'R',veces:3,...(D.dap||{})};
  const moneda=c.u==='UF'?'UF':'CLP';
  const tipo=moneda==='UF'?'U':c.tipo==='R'?'R':'U';
  const dias=+(c.dias||91);
  const monto=parseNum(c.monto,moneda==='UF'?'decimal':'miles');
  const prodRef={n:moneda==='UF'?'Depósito a plazo UF':'Depósito a plazo',u:moneda,t:0,v:0};
  const periodos=moneda==='CLP'&&tipo==='R'?Math.max(2,Math.min(12,+c.veces||3)):1;
  let totalBase=monto;
  for(let periodo=0;periodo<periodos;periodo++)totalBase=deposito(prodRef,totalBase,dias);
  const interes=totalBase-monto;
  const diasTotales=moneda==='CLP'&&tipo==='R'?dias*periodos:dias;
  const convertirUF=valor=>UF>0?clp(valor*UF):'UF no disponible (API)';
  const ofertas=DAP_OFERTAS[moneda]||[];
  const filasOfertas=ofertas.map(o=>{
    const extraInfo=moneda==='UF'
      ?`Tasa ref. anual: ${fmtComparacionPct(o.tasaAnual||0)}`
      :`Mensual ref.: ${fmtComparacionPct(o.tasaMensual||0)}`;
    return`<tr><td>${o.dias} días</td><td>${fmtComparacionPct(o.tasaPeriodo)}</td><td>${extraInfo}</td></tr>`;
  }).join('');

  $('dapBox').innerHTML=`
    <div class="c">
      <h3>Simula tu depósito</h3>
      <div class="toolbar dap-inputs" style="margin-top:8px">
        <label class="field">Moneda
        <select onchange="actualizarDAP('u',this.value)">
          <option value="CLP" ${moneda==='CLP'?'selected':''}>CLP</option>
          <option value="UF" ${moneda==='UF'?'selected':''}>UF</option>
        </select>
        </label>
        <label class="field">Monto inicial
        <input type="text" inputmode="decimal" class="num-miles" data-mode="${moneda==='UF'?'decimal':'miles'}" data-dec="${moneda==='UF'?2:0}" value="${esc(fmtInputNum(monto,moneda==='UF'?2:0,moneda==='UF'?'decimal':'miles'))}" placeholder="Monto inicial" onchange="actualizarDAP('monto',parseNum(this.value,'${moneda==='UF'?'decimal':'miles'}'))">
        </label>
        <label class="field">Plazo de cada período
        <select onchange="actualizarDAP('dias',+this.value)">
          ${[30,91,183,365].map(d=>`<option value="${d}" ${dias===d?'selected':''}>${d} días</option>`).join('')}
        </select>
        </label>
        ${moneda==='CLP'?`<label class="field">Modalidad
        <select onchange="actualizarDAP('tipo',this.value)">
          <option value="R" ${tipo==='R'?'selected':''}>Renovable</option>
          <option value="U" ${tipo==='U'?'selected':''}>Pago único al vencimiento</option>
        </select>
        </label>${tipo==='R'?`<label class="field">Períodos (incluye el inicial)
        <select onchange="actualizarDAP('veces',this.value)">
          ${[2,3,4,6,12].map(n=>`<option value="${n}" ${periodos===n?'selected':''}>${n}</option>`).join('')}
        </select>
        </label>`:''}`:'<p class="hint">En UF se simula un solo depósito, sin renovación.</p>'}
      </div>
      <div class="account-metrics" style="margin-top:12px">
        ${fila('Monto inicial',moneda==='UF'?`UF ${monto.toLocaleString('es-CL',{maximumFractionDigits:2})}`:clp(monto))}
        ${moneda==='UF'?fila('Monto inicial en CLP',convertirUF(monto)):''}
        ${fila('Interés estimado',moneda==='UF'?`UF ${interes.toLocaleString('es-CL',{maximumFractionDigits:4})}`:clp(interes),'pos')}
        ${moneda==='UF'?fila('Interés estimado en CLP',convertirUF(interes),'pos'):''}
        ${fila('Total al vencimiento',moneda==='UF'?`UF ${totalBase.toLocaleString('es-CL',{maximumFractionDigits:4})}`:clp(totalBase))}
        ${moneda==='UF'?fila('Total al vencimiento en CLP',convertirUF(totalBase)):''}
        ${moneda==='UF'?fila('Valor UF usado (API)',UF>0?clp(UF):'UF no disponible'):''}
        ${fila('Modalidad de pago',moneda==='UF'?'Pago único':tipo==='R'?'Renovable':'Pago único')}
        ${fila('Duración total estimada',`${diasTotales} días`)}
        ${fila('Actualización tasas',DAP_TASAS_FECHA)}
      </div>
    </div>
    <div class="c" style="margin-top:14px">
      <h3>Tasas referenciales (${moneda})</h3>
      <table><thead><tr><th>Plazo</th><th>Tasa período</th><th>Detalle</th></tr></thead><tbody>${filasOfertas}</tbody></table>
    </div>`;
  document.querySelectorAll('#dapBox .num-miles').forEach(el=>wireMilesInput(el,el.dataset.mode||'miles',+(el.dataset.dec||0)));
}
function pintar(){historial();simular();apv();dap()}
function cambio(){guardar();productos();pintar()}
function programarRenovacionSesion(){
  if(sessionRefreshTimer)window.clearInterval(sessionRefreshTimer);
  sessionRefreshTimer=window.setInterval(async()=>{
    if(!authenticatedUser||document.visibilityState==='hidden'||sessionRefreshPending)return;
    sessionRefreshPending=true;
    try{
      const{data,error}=await supabaseClient.auth.refreshSession();
      if(error)throw error;
      if(data.session?.user)authenticatedUser=data.session.user;
    }catch(error){
      console.error('No se pudo renovar el token de sesión:',error);
      setSaveStatus('err',`Error al renovar sesión: ${error.message}`);
    }finally{sessionRefreshPending=false}
  },SESSION_REFRESH_MS);
}
const leerArchivo=f=>new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(rd.result.split(',')[1]);rd.onerror=()=>rej(rd.error);rd.readAsDataURL(f)});
$('fo').onchange=async e=>{
  const files=[...e.target.files];if(!files.length)return;
  const target=destino,leidos=[],err=[],faltantes=[];
  for(const f of files){
    if(!/\.pdf$/i.test(f.name)||f.size>MAX_PDF_BYTES){err.push(`${f.name} (tamaño o formato inválido)`);continue}
    try{
      const b64=await leerArchivo(f);
      const j=await post('/api/folleto',{pdf:b64,nombre:f.name});
      const{n,serie}=splitNombreSerie(j.base||j.nombre||f.name.replace(/\.pdf$/i,''),j.serie||'');
      if(Array.isArray(j.faltantes)&&j.faltantes.length)faltantes.push(`${f.name}: falta ${j.faltantes.join(', ')}`);
      leidos.push({
        n:n||'FONDO MUTUO',
        serie,
        t:parseNum(j.rentabilidad,'decimal'),
        v:parseNum(j.volatilidad,'decimal'),
        rec:parseNum(j.recomendado,'miles'),
        riesgo:riesgoNivel(j.riesgo_nivel||j.riesgo)||''
      });
    }catch(x){err.push(`${f.name}: ${x.message}`)}
  }
  if(target<0&&isAdmin&&leidos.length){
    const sinRiesgo=leidos.filter(x=>esFondoMutuo(x.n)&&!x.riesgo);
    if(sinRiesgo.length){
      const elegido=await pedirRiesgoLote(sinRiesgo.length,'Medio');
      if(elegido===null)return;
      sinRiesgo.forEach(x=>x.riesgo=elegido);
    }
  }
  for(const item of leidos){
    if(target<0&&isAdmin){
      const nuevoFondo={
        n:item.n,serie:item.serie,u:'CLP',t:item.t,v:item.v,min:0,rec:item.rec,
        riesgo:item.riesgo,regimen:'A',perfil:'',inicio:INICIO_DEF,
        ganado:0,retiros:0,cargoMensual:0,bonoFiscal:0,reajusteUFValor:0,
        reajusteUF:false,cuotas:0,valorCuota:0,inversionBruta:0,active:false
      };
      if(!existeProd(item.n,item.serie,item.riesgo)){
        D.prod.push(nuevoFondo);
        await publicarCatalogoAdmin(nuevoFondo);
      }
    }else if(target>=0){
      Object.assign(D.prod[target],{
        t:item.t||D.prod[target].t,
        v:item.v||D.prod[target].v,
        rec:item.rec||D.prod[target].rec,
        riesgo:item.riesgo||D.prod[target].riesgo
      });
    }
  }
  if(leidos.length)cambio();
  const partes=[];
  if(leidos.length)partes.push(`Procesado(s): ${leidos.length}`);
  if(faltantes.length)partes.push(`Incompletos: ${faltantes.join(' · ')}`);
  if(err.length)partes.push(`Errores: ${err.join(', ')}`);
  $('av').textContent=partes.join(' | ');
};

document.querySelectorAll('nav button[data-v]').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav button[data-v],.v').forEach(x=>x.classList.toggle('on',x==b||x.id==b.dataset.v));
  if(b.dataset.v==='cue')cargarVistaCuenta();
});
['m','modo','pl','inf','estQ','estTipo','estOrden'].forEach(i=>$(i).addEventListener(i==='estQ'?'input':'change',simular));
['cfgQ','cfgTipo'].forEach(i=>$(i).addEventListener(i==='cfgQ'?'input':'change',productos));
wireMilesInput($('m'),'miles',0);wireMilesInput($('inf'),'decimal',2);
$('cards').addEventListener('input',e=>{if(e.target.closest('[data-entry-field]'))capturarBorradorRegistro()});
$('rf').addEventListener('change',()=>{
  if(registroDraft)registroDraft.fecha=$('rf').value;
  historial();
});
$('ru').addEventListener('change',cambiarMonedaRegistro);
function exportar(){
  const tituloAnterior=document.title,conEstimaciones=estimacionesActuales.length>0;
  const limpiar=()=>{
    document.body.classList.remove('printing-report','print-with-estimates');
    document.title=tituloAnterior;
  };
  document.body.classList.add('printing-report');
  document.body.classList.toggle('print-with-estimates',conEstimaciones);
  document.title=`${new Date().toLocaleDateString('sv')} Cuentas`;
  window.addEventListener('afterprint',limpiar,{once:true});
  try{window.print()}catch(error){limpiar();throw error}
}
$('rf').value=fechaLocal();

async function cargarDatos(user){
  if(!user)return;
  await cargarRolAdmin(user);
  const uid=user.id,cacheKey=`${STORAGE_KEY}:${uid}`;
  let remoto=null,cache=null;
  try{const t=localStorage.getItem(cacheKey);if(t)cache=JSON.parse(t)}catch(_){}
  try{const{data}=await supabaseClient.from('user_data').select('data').eq('user_id',uid).maybeSingle();if(data?.data)remoto=data.data}catch(_){}
  D=remoto||cache||{ver:5,prod:base(),reg:[]};
  normalizarDatos();
  await sincronizarCatalogoGlobal();
  productos();pintar();
  authenticatedUser=user;
  $('userEmail').textContent=`${user.email||''}${isAdmin?' (Admin)':''}`;
  document.body.classList.add('authenticated');
  setSaveStatus('','Sincronizado con tu cuenta');
  programarRenovacionSesion();
}
function setAuthMessage(t,c=''){const el=$('authMessage');el.textContent=t;el.className=`auth-message ${c}`}
function estadoCampo(id,t,c=''){const el=$(id);el.textContent=t;el.className=`auth-feedback ${c}`}
let authMode='login',authPending=false;
function validarAuth(){
  const e=$('authEmail').value.trim(),p=$('authPassword').value,c=$('authConfirm').value;
  const eOk=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e),pOk=p.length>=6&&p.length<=8&&/[A-Z0-9]/.test(p),cOk=authMode!=='signup'||(c.length>0&&c===p);
  estadoCampo('emailFeedback',e?eOk?'Correcto':'Correo inválido':'',e?(eOk?'valid':'invalid'):'');
  estadoCampo('passwordFeedback',p?pOk?'Correcto':'6–8 caracteres y mayúscula o número':'',p?(pOk?'valid':'invalid'):'');
  $('authSubmit').disabled=authPending||!eOk||!pOk||!cOk;return eOk&&pOk&&cOk;
}
$('authEmail').addEventListener('input',validarAuth);$('authPassword').addEventListener('input',validarAuth);$('authConfirm').addEventListener('input',validarAuth);
$('authToggle').onclick=()=>{authMode=authMode==='login'?'signup':'login';const s=authMode==='signup';$('authTitle').textContent=s?'Crear cuenta':'Iniciar sesión';$('confirmField').hidden=!s;$('authSubmit').textContent=s?'Registrarme':'Iniciar sesión';$('authToggle').textContent=s?'Ya tengo cuenta':'Crear cuenta';validarAuth()};
$('authForm').onsubmit=async e=>{
  e.preventDefault();if(!supabaseClient||!validarAuth())return;authPending=true;validarAuth();
  try{
    const em=$('authEmail').value.trim().toLowerCase(),pw=$('authPassword').value;
    const res=authMode==='signup'?await supabaseClient.auth.signUp({email:em,password:pw}):await supabaseClient.auth.signInWithPassword({email:em,password:pw});
    if(res.error)throw res.error;
    if(res.data.session?.user)await cargarDatos(res.data.session.user);
    else setAuthMessage('Revisa tu correo para confirmar la cuenta.','success');
  }catch(err){setAuthMessage(err.message,'error')}finally{authPending=false;validarAuth()}
};
$('btnLogout').onclick=async()=>{if(!supabaseClient)return;await supabaseClient.auth.signOut();document.body.classList.remove('authenticated');authenticatedUser=null;isAdmin=false;if(sessionRefreshTimer)window.clearInterval(sessionRefreshTimer);sessionRefreshTimer=null};
(async()=>{
  try{
    const cfg=await (await fetch('/api/config',{cache:'no-store'})).json();
    supabaseClient=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    const{data}=await supabaseClient.auth.getSession();
    if(data.session?.user)await cargarDatos(data.session.user);
  }catch(e){setAuthMessage(e.message,'error')}
})();
function ponerUF(j,o){
  if(!Number.isFinite(+j.valor)||+j.valor<=0)throw Error('Valor UF inválido');
  UF=+j.valor;UF_ORIGEN=o||'API';
  if(Number.isFinite(+j.utm)&&+j.utm>0)UTM=+j.utm;
  $('uf').innerHTML=`UF al ${esc(j.fecha)}<br><strong>${clp(UF)}</strong>`;
  simular();apv();dap();
}
(async()=>{
  try{
    const respuesta=await fetch('/api/uf',{cache:'no-store'});
    const indicador=await respuesta.json();
    if(!respuesta.ok)throw Error(indicador.error||`HTTP ${respuesta.status}`);
    ponerUF(indicador,'');
  }catch(error){
    $('uf').textContent=`UF no disponible: ${error.message}`;
  }
})();
function validarRutCL(rut) {
  const clean = String(rut || '').replace(/\./g, '').replace(/-/g, '').trim().toUpperCase();
  if (!clean) return true; // opcional
  if (!/^\d{7,8}[0-9K]$/.test(clean)) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  let sum = 0, mul = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const mod = 11 - (sum % 11);
  const expected = mod === 11 ? '0' : mod === 10 ? 'K' : String(mod);
  return dv === expected;
}

function setCueMsg(texto, isError = false) {
  const el = $('cueMsg');
  if (!el) return;
  el.textContent = texto;
  el.style.color = isError ? 'var(--be-red)' : 'var(--be-green)';
}

async function cargarVistaCuenta() {
  if (!window.sb || !window.currentUser) return;
  $('cueEmailActual').textContent = window.currentUser.email || '—';

  const { data: prof, error } = await window.sb
    .from('profiles')
    .select('full_name, role, is_active')
    .eq('user_id', window.currentUser.id)
    .maybeSingle();

  if (error) {
    setCueMsg('No se pudo cargar tu perfil: ' + error.message, true);
    return;
  }

  if (prof) {
    if (prof.is_active === false) {
      await window.sb.auth.signOut();
      avisar('Cuenta deshabilitada', 'Esta cuenta se encuentra deshabilitada. Contacta al administrador para reactivarla.');
      return;
    }
    $('cueNombre').value = prof.full_name || '';
    $('cueRol').textContent = prof.role === 'admin' ? 'Administrador' : 'Usuario';
    $('cueEstado').textContent = prof.is_active ? 'Activa' : 'Deshabilitada';
    $('cueEstado').className = prof.is_active ? 'pos' : 'neg';
  }
}

async function guardarPerfilCuenta() {
  if (!window.sb || !window.currentUser) return;
  const full_name = $('cueNombre').value.trim();

  const { error } = await window.sb
    .from('profiles')
    .update({ full_name, updated_at: new Date().toISOString() })
    .eq('user_id', window.currentUser.id);

  if (error) return setCueMsg('Error al guardar: ' + error.message, true);
  setCueMsg('Información personal actualizada.');
}

async function guardarPerfilCuenta() {
  if (!supabaseClient || !authenticatedUser) return;
  const full_name = $('cueNombre').value.trim();
  const rut = $('cueRut').value.trim().toUpperCase();

  if (rut && !validarRutCL(rut)) {
    return setCueMsg('El RUT ingresado no es válido.', true);
  }

  const { error } = await supabaseClient
    .from('profiles')
    .update({ full_name, rut, updated_at: new Date().toISOString() })
    .eq('user_id', authenticatedUser.id);

  if (error) return setCueMsg('Error al guardar: ' + error.message, true);
  setCueMsg('Información personal actualizada.');
}

async function cambiarCorreoCuenta() {
  if (!supabaseClient) return;
  const email = $('cueEmailNuevo').value.trim();
  if (!email || !email.includes('@')) {
    return setCueMsg('Ingresa un correo electrónico válido.', true);
  }
  const { error } = await supabaseClient.auth.updateUser({ email });
  if (error) return setCueMsg('No se pudo solicitar el cambio: ' + error.message, true);
  $('cueEmailNuevo').value = '';
  setCueMsg('Solicitud enviada. Revisa tu correo para confirmar el cambio.');
}

async function cambiarPasswordCuenta() {
  if (!supabaseClient) return;
  const p1 = $('cuePass1').value;
  const p2 = $('cuePass2').value;
  if (p1.length < 8) {
    return setCueMsg('La nueva contraseña debe tener al menos 8 caracteres.', true);
  }
  if (p1 !== p2) {
    return setCueMsg('Las contraseñas no coinciden.', true);
  }
  const { error } = await supabaseClient.auth.updateUser({ password: p1 });
  if (error) return setCueMsg('Error al actualizar contraseña: ' + error.message, true);
  $('cuePass1').value = '';
  $('cuePass2').value = '';
  setCueMsg('Contraseña actualizada correctamente.');
}

function exportarMisDatosJson() {
  const blob = new Blob([JSON.stringify(D, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mis_datos_bancoestado_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function deshabilitarCuenta() {
  if (!supabaseClient || !authenticatedUser) return;
  if (!$('cueConfirmLey').checked) {
    return setCueMsg('Debes marcar la casilla de confirmación antes de deshabilitar tu cuenta.', true);
  }
  const ok = await confirmar(
    'Deshabilitar cuenta',
    'Tu cuenta quedará deshabilitada (no podrás volver a iniciar sesión hasta solicitar reactivación). ¿Confirmas?'
  );
  if (!ok) return;

  const reason = $('cueMotivoBaja').value || 'Solicitado por el usuario';
  const { error } = await supabaseClient
    .from('profiles')
    .update({
      is_active: false,
      disabled_at: new Date().toISOString(),
      disabled_reason: reason,
      updated_at: new Date().toISOString()
    })
    .eq('user_id', authenticatedUser.id);

  if (error) return setCueMsg('No se pudo deshabilitar la cuenta: ' + error.message, true);
  await supabaseClient.auth.signOut();
  location.reload();
};
