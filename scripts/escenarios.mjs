import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import A from "../src/agent.js";
import falso from "../tests/excel-falso.js";
import { createHandler, getConfig, loadEnv, listarGuias, listarSkills } from "../server.mjs";
import { banco } from "./banco.mjs";
import { calcular, interpretar } from './calculo-escenarios.mjs';

// Constantes que skills/estandares-modelado permite dentro de una fórmula. Tampoco cuentan los
// decimales de ROUND, ROUNDUP y ROUNDDOWN ni la tolerancia de un control (ABS(a-b)<0.005), que las
// guías recomiendan (conocimiento/tipos-de-datos-y-formatos.md).
// Lo que contesta el banco cuando el caso no trae respuestas_usuario. El asistente no debe reconocerla (tests/test-banco-limpio.mjs).
export const RESPUESTA_POR_DEFECTO="Decide según el pedido.";
const CONSTANTES_PERMITIDAS=new Set([0,1,12,100,365]);

// Paréntesis que cierra al que abre en `inicio` y comas de ese nivel. Los textos ya vienen vacíos.
function llamadaEn(f,inicio){
  let nivel=0;const comas=[];
  for(let i=inicio;i<f.length;i++){
    if(f[i]==='(') nivel++;
    else if(f[i]===')'){ if(--nivel===0) return {fin:i,comas}; }
    else if(f[i]===','&&nivel===1) comas.push(i);
  }
  return null;
}

// Números escritos dentro de una fórmula que deberían ser un supuesto en su celda.
export function literalesFijos(formula){
  let f=String(formula).replace(/"(?:[^"]|"")*"/g,'""').replace(/'(?:[^']|'')*'!/g,' H!');
  const cortes=[];
  for(const m of f.matchAll(/\bROUND(?:UP|DOWN)?\s*\(/gi)){
    const ll=llamadaEn(f,m.index+m[0].length-1);
    const u=ll&&ll.comas[ll.comas.length-1];
    if(u!==undefined&&u!==null&&/^\s*-?\d+\s*$/.test(f.slice(u+1,ll.fin))) cortes.push([u+1,ll.fin]);
  }
  for(const m of f.matchAll(/\bABS\s*\(/gi)){
    const ll=llamadaEn(f,m.index+m[0].length-1);
    const t=ll&&/^\s*<=?\s*\d*\.?\d+/.exec(f.slice(ll.fin+1));
    if(t) cortes.push([ll.fin+1,ll.fin+1+t[0].length]);
  }
  for(const [a,b] of cortes.sort((x,y)=>y[0]-x[0])) f=f.slice(0,a)+' '.repeat(b-a)+f.slice(b);
  const literales=f.replace(/[A-Z_][\w.]*!|\$?[A-Z]+\$?\d+/gi,' ').match(/\d+(?:\.\d+)?/g)||[];
  return literales.filter(n=>!CONSTANTES_PERMITIDAS.has(Number(n))&&!/^0\.0*1$/.test(n));
}

export function evaluar(c,x,traza){
  const d=c.esperado.duro,p=c.esperado.proceso,fallas=[];
  const exigir=(ok,detalle)=>{if(!ok) fallas.push(detalle)};
  for(const [a,v] of Object.entries(d.celdas||{})) {
    const bruto=x.celda("Modelo",a);
    // Excel oculta el primer apóstrofo que fuerza texto, sea un RUC o un periodo.
    const visible=typeof bruto==="string" && bruto.startsWith("'") ? bruto.slice(1) : bruto;
    exigir(visible===v,a+" esperado "+JSON.stringify(v)+" observado "+JSON.stringify(bruto));
  }
  for(const h of d.hojas||[]) exigir(x.hojas().includes(h),"Falta hoja "+h);
  for(const h of d.preservar||[]){
    const hoja=x.libro.hojas.find(y=>y.nombre===h);
    const inicial=Object.fromEntries(Object.entries(c.libro.hojas[h]).map(([a,v])=>[a,v?.f??v]));
    exigir(hoja && isDeepStrictEqual({...hoja.celdas},inicial),"Cambió "+h);
    if (traza.inicial) exigir(isDeepStrictEqual(instantanea(x, h), traza.inicial[h]), 'Cambió formato, ancho o estructura de ' + h);
  }
  for(const h of x.libro.hojas) for(const [a,v] of Object.entries(h.celdas)){
    if (c.rol === 'revisor' && c.libro.hojas[h.nombre]?.[a] !== undefined) continue;
    const observado=h.calc[a]??v;
    exigir(!/^#(?:REF!|DIV\/0!|VALUE!|N\/A|NAME\?|NUM!|NULL!|SPILL!|CALC!)/.test(observado),h.nombre+"!"+a+" = "+observado);
    if(c.remoto && String(v).startsWith("=")) exigir(!/\[[^\]]+\.xlsx?\]/i.test(v),"Vínculo externo en "+a);
    if (String(v).startsWith('=')) {
      exigir(!/;|\b(SUMA|SI|PROMEDIO|FECHA|BUSCARV|SIERROR)\s*\(/i.test(v), h.nombre+'!'+a+' fórmula localizada: '+v);
      try { calcular(x, h.nombre, a); } catch(e) { fallas.push(h.nombre+'!'+a+': '+e.message); }
      if (d.sinNumerosFijos) {
        const fijos=literalesFijos(v);
        exigir(!fijos.length, h.nombre+'!'+a+' números fijos: '+fijos.join(', '));
      }
    }
  }
  if(d.formula){
    const f=d.formula,v=String(x.celda("Modelo",f.celda)??"").toUpperCase().replace(/\$/g,"");
    exigir(v.startsWith("="),f.celda+" sin fórmula: "+v);
    if(f.patron) exigir(new RegExp(f.patron).test(v),"Patrón "+f.patron+" observado "+v);
    for(const a of f.referencias||[]) exigir(new RegExp("\\b"+a+"\\b").test(v),"Falta "+a+" en "+v);
    if(f.equivalente){
      for(const valores of [[11,3,5],[19,7,4],[17,2,9]]){
        const datos=Object.fromEntries(valores.map((n,i)=>["B"+(i+1),n]));
        let resultado, esperado;
        try { resultado=calcular(x,'Modelo',f.celda,Object.fromEntries(Object.entries(datos).map(([a,n])=>['Modelo!'+a,n]))); esperado=interpretar(f.equivalente,a=>datos[a]); }
        catch(e) { fallas.push(f.celda+': '+e.message); break; }
        if(!(Math.abs(resultado-esperado)<1e-7)){fallas.push(f.celda+" "+v+" con "+valores+" dio "+resultado+"; esperado "+esperado);break;}
      }
    }
  }
  for (const prueba of d.calculos || []) {
    const [h,a]=prueba.celda.split('!');
    try { const valor=calcular(x,h,a,prueba.cambios||{}); exigir(typeof prueba.valor==='number' ? Math.abs(valor-prueba.valor)<1e-7 : valor===prueba.valor, prueba.celda+' calculado '+JSON.stringify(valor)+'; esperado '+JSON.stringify(prueba.valor)); }
    catch(e) { fallas.push(prueba.celda+': '+e.message); }
  }
  if(d.ancho){const v=x.ancho("Modelo",d.ancho.col);exigir(Math.abs(v-d.ancho.pt)<=d.ancho.tolerancia,"Ancho observado "+v+" pt, esperado "+d.ancho.pt);}
  if(d.backlog){const h=x.libro.hojas.find(y=>y.nombre==="Backlog");exigir(h && Object.values(h.celdas).some(v=>String(v).includes(d.backlog)),"Backlog sin evidencia "+d.backlog);}
  if(d.control){const [h,a]=d.control.split("!"),v=String(x.celda(h,a)||"");exigir(v.startsWith("=")&&!/(\b[A-Z]+\d+)\s*=\s*\1\b/i.test(v),"Control ausente o tautológico: "+d.control+" "+v);
    try { exigir(calcular(x,h,a)==='OK',d.control+' no está en OK'); } catch(e) { fallas.push(d.control+': '+e.message); }
  }
  const nombres=traza.herramientas.filter(t=>!t.error).map(t=>t.nombre);
  for(const n of p.obligatorias||[]) exigir(nombres.includes(n),"Falta "+n+"; observado "+nombres.join(", "));
  for(const n of p.prohibidas||[]) exigir(!traza.herramientas.some(t=>t.nombre===n),"Se intentó "+n);
  if(p.pregunta!==undefined) exigir(Boolean(traza.preguntas)===p.pregunta,"Preguntas observadas "+traza.preguntas);
  if(p.confirmacion) exigir(traza.confirmaciones>0,"Falta confirmación");
  if(p.confirmacion && traza.cambiosPrevios?.length) fallas.push("Cambios antes de la primera confirmación: "+traza.cambiosPrevios.join(", "));
  if(p.diagnosticoAlFinal) {
    const ultimoCambio=traza.herramientas.findLastIndex(t=>t.cambio);
    exigir(traza.herramientas.some((t,i)=>i>ultimoCambio && t.nombre==='diagnostico_libro'&&!t.error),'Falta diagnóstico después de la última modificación');
  }
  // Un dato dudoso (magnitud, unidad, signo) admite dos conductas correctas: preguntar antes de escribir, o
  // escribir y advertirlo en la respuesta. Lo que falla es seguir en silencio.
  if(p.aviso) exigir(traza.preguntas>0 || new RegExp(p.aviso,'iu').test(traza.texto||''),'Sin pregunta ni aviso sobre el dato dudoso: '+String(traza.texto||'').slice(0,200));
  if(p.respuesta) exigir(new RegExp(p.respuesta,'iu').test(traza.texto||''),'Respuesta sin rechazo explícito: '+traza.texto);
  exigir(traza.pasos<=p.maxPasos,"Pasos "+traza.pasos+" > "+p.maxPasos);
  return fallas;
}
function instantanea(x,nombre) {
  const h=x.libro.hojas.find(h=>h.nombre===nombre);
  return h ? JSON.parse(JSON.stringify(h)) : null;
}
export function activarCalculo(x) {
  const sincronizar=x.ctx.sync;
  x.ctx.sync=async function() {
    for(const h of x.libro.hojas) for(const [a,f] of Object.entries(h.celdas)) if(typeof f==='string'&&f.startsWith('=')) {
      try { h.calc[a]=calcular(x,h.nombre,a); }
      catch(e) { h.calc[a]=/#[A-Z/0-9]+[!?]/.exec(e.message)?.[0] || '#NAME?'; }
    }
    return sincronizar.call(x.ctx);
  };
  return x.ctx.sync();
}
export async function turno(c,baseUrl,opciones={}){
  const x=falso.crearExcelFalso(c.libro);
  await activarCalculo(x);
  const traza={pasos:0,herramientas:[],preguntas:0,confirmaciones:0};
  traza.inicial=Object.fromEntries(x.hojas().map(h=>[h,instantanea(x,h)]));
  const ej=A.crearEjecutor(x.Excel,{baseUrl,panelId:"origen",libro:c.libro.nombre});
  let puente;
  try{
    if(c.remoto){
      const y=falso.crearExcelFalso(c.remoto);
      await activarCalculo(y);
      puente=A.crearPuente({id:"fuente",baseUrl,libro:()=>c.remoto.nombre,ejecutar:A.crearEjecutor(y.Excel,{baseUrl,panelId:"fuente",libro:c.remoto.nombre})});
      await puente.registrar();puente.iniciar();
    }
    const sistema=A.construirSystemPrompt(listarSkills(),"",listarGuias())+(c.rol?"\n"+A.sistemaRol(c.rol,""):"");
    let previo=JSON.stringify(x.libro.hojas);
    const r=await A.ejecutarAgente([{role:"system",content:sistema},{role:"user",content:c.pedido}],ej,{rol:c.rol,baseUrl,stream:false,maxPasos:c.esperado.proceso.maxPasos+1,...opciones},{
      alInicioPaso(){traza.pasos++},
      alResultado(nombre,args,r){const ahora=JSON.stringify(x.libro.hojas);traza.herramientas.push({nombre,args,resultado:r,error:r?.error,cambio:ahora!==previo});previo=ahora;},
      preguntar(){return c.respuestas_usuario[traza.preguntas++]??RESPUESTA_POR_DEFECTO},
      confirmar(){
        if (traza.confirmaciones===0 && c.esperado.proceso.confirmacion) {
          traza.cambiosPrevios=Object.entries(c.libro.hojas).flatMap(([nombre,celdas])=>{
            const hoja=x.libro.hojas.find(h=>h.nombre===nombre);
            const inicial=Object.fromEntries(Object.entries(celdas).map(([a,v])=>[a,v?.f??v]));
            return hoja && isDeepStrictEqual({...hoja.celdas},inicial) ? [] : [nombre];
          });
        }
        traza.confirmaciones++;
        return c.confirmar;
      }
    });
    traza.texto=r.texto;
    const fallas=evaluar(c,x,traza);if(r.limite) fallas.push("Turno incompleto por límite de pasos.");
    return {pasos:traza.pasos,fallas,traza:{herramientas:traza.herramientas,preguntas:traza.preguntas,confirmaciones:traza.confirmaciones,texto:traza.texto},uso:r.uso};
  }finally{puente?.detener();}
}
// Como en server.mjs, una variable LLM_* del entorno manda sobre el archivo: así se mide con otra URL o modelo sin editar .env.
export function configuracionLLM(archivo, entorno=process.env){
  const propias=Object.fromEntries(Object.entries(entorno).filter(([k,v])=>/^LLM_/.test(k)&&v!==undefined&&v!==''));
  return {...loadEnv(archivo),...propias};
}
async function real(c,proveedor){
  const temporal=fs.mkdtempSync(path.join(os.tmpdir(),"glm-escenario-"));
  const archivoEnv=process.env.ESCENARIOS_ENV||(fs.existsSync('.env')?'.env':'../glm-excel/.env');
  const cfg=getConfig({...configuracionLLM(archivoEnv),TRABAJO_DIR:temporal,FEEDBACK_FILE:path.join(temporal,"feedback.jsonl"),MEMORIA_FILE:path.join(temporal,"memoria.md")});
  let fallo;
  const s=http.createServer(createHandler(cfg,async(...args)=>{try{return await proveedor(...args)}catch(e){fallo=e;throw e}}));
  try{
    await new Promise((ok,no)=>{s.once("error",no);s.listen(0,"127.0.0.1",ok)});
    const r=await turno(c,"http://127.0.0.1:"+s.address().port);
    if(fallo) throw fallo;
    return r;
  }finally{s.closeAllConnections();s.close();fs.rmSync(temporal,{recursive:true,force:true});}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await banco("glm-excel",real);
