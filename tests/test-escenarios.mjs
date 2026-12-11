import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { turno, evaluar, activarCalculo, configuracionLLM, literalesFijos } from '../scripts/escenarios.mjs';
import falso from './excel-falso.js';
import { calcular, interpretar } from '../scripts/calculo-escenarios.mjs';
import { motivoCuota, reanudarCorridas } from '../scripts/banco.mjs';

test('el banco distingue una escritura correcta de un turno que solo afirma haberla hecho', async () => {
  const caso = JSON.parse(readFileSync(new URL('./escenarios/ruc.json', import.meta.url)));
  for (const escribe of [true, false]) {
    const mensajes = [];
    if (escribe) mensajes.push({role:'assistant', tool_calls:[{id:'uno', type:'function', function:{
      name:'escribir_rango', arguments:JSON.stringify({hoja:'Modelo',direccion:'A1',rango:'A1',valores:[['00123456789']]})
    }}]});
    mensajes.push({role:'assistant', content:'Listo.'});
    const fetch = async () => Response.json({choices:[{message:mensajes.shift()}]});
    const resultado = await turno(caso, '', {fetch});
    assert.equal(resultado.fallas.length === 0, escribe, resultado.fallas.join('\n'));
  }
});

test('cci: un código escrito como ="…" queda como texto literal y el caso pasa', async () => {
  const caso = JSON.parse(readFileSync(new URL('./escenarios/cci.json', import.meta.url)));
  const codigo = caso.esperado.duro.celdas.A1;
  const mensajes = [
    {role:'assistant', tool_calls:[{id:'uno', type:'function', function:{name:'escribir_rango', arguments:JSON.stringify({hoja:'Modelo',rango:'A1',valores:[['="'+codigo+'"']]})}}]},
    {role:'assistant', content:'Listo.'},
  ];
  const fetch = async () => Response.json({choices:[{message:mensajes.shift()}]});
  const resultado = await turno(caso, '', {fetch});
  assert.deepEqual(resultado.fallas, []);
});

test('calcula referencias, hojas, rangos y controles sin usar el cero del simulador', () => {
  const x=falso.crearExcelFalso({hojas:{Modelo:{B1:100,B2:40,B3:60,B6:'=IF(ABS(B1-SUM(B2:B3))<0.001,"OK","ERROR")'},Caja:{B1:'=Modelo!B1+Modelo!B2'}}});
  assert.equal(calcular(x,'Modelo','B6'),'OK');
  assert.equal(calcular(x,'Modelo','B6',{'Modelo!B1':101}),'ERROR');
  assert.equal(calcular(x,'Caja','B1'),140);
  assert.equal(interpretar('=DATE(2026,12,6)',()=>{}),46362);
  assert.throws(()=>interpretar('=NOEXISTE(1)',()=>{}),/no soportada/);
  assert.throws(()=>interpretar('=1/0',()=>{}),/#DIV/);
  x.libro.hojas[0].celdas.B4='=B4';
  assert.throws(()=>calcular(x,'Modelo','B4'),/circular/);
});

test('el agente recibe cálculos reales al escribir y leer, también tras modificar un supuesto',async()=>{
  const A=(await import('../src/agent.js')).default;
  const x=falso.crearExcelFalso({hojas:{Modelo:{B1:10,B2:20}}});await activarCalculo(x);
  const ejecutar=A.crearEjecutor(x.Excel);
  const r=await ejecutar('escribir_rango',{hoja:'Modelo',rango:'B3',valores:[['=SUM(B1:B2)']]});
  assert.equal(r.resultados_formulas.B3,30);
  await ejecutar('escribir_rango',{hoja:'Modelo',rango:'B1',valores:[[15]],sobrescribir:true});
  const leido=await ejecutar('leer_rango',{hoja:'Modelo',rango:'B3'});
  assert.ok(JSON.stringify(leido).includes('35'),JSON.stringify(leido));
});

test('el agente corrige el diagnóstico prematuro y el banco detecta fórmulas fijas y errores de cálculo', async () => {
  const caso=JSON.parse(readFileSync(new URL('./escenarios/modelo-caja.json',import.meta.url)));
  for(const correcto of [true,false]) {
    const escritura={name:'escribir_rango',arguments:JSON.stringify({hoja:'Modelo',direccion:'B6:D6',rango:'B6:D6',valores:[[correcto?'=B1+B2-B3':'=30','=B6+C2-C3','=C6+D2-D3']]})};
    const diagnostico={name:'diagnostico_libro',arguments:'{}'};
    const funciones=correcto?[escritura,diagnostico]:[diagnostico,escritura];
    const guion=funciones.map((f,i)=>({role:'assistant',tool_calls:[{id:String(i),type:'function',function:f}]}));
    guion.push({role:'assistant',content:'Listo'});
    const r=await turno(caso,'',{fetch:async()=>Response.json({choices:[{message:guion.shift()}]})});
    assert.equal(r.fallas.length===0,correcto,r.fallas.join('\n'));
    if(!correcto){
      assert.equal(r.traza.herramientas.at(-1).nombre,'diagnostico_libro');
      assert.equal(r.traza.herramientas.filter(t=>t.nombre==='diagnostico_libro').length,2);
      assert.ok(r.fallas.some(f=>f.includes('números fijos')));
      assert.ok(r.fallas.some(f=>f.includes('calculado')));
    }
  }
});

test('detecta preguntas omitidas, herramientas prohibidas y escrituras previas a confirmar', () => {
  const c={libro:{hojas:{Modelo:{A1:'Conservar'}}},esperado:{duro:{preservar:['Modelo']},proceso:{maxPasos:2,pregunta:true,confirmacion:true,prohibidas:['ejecutar_python']}}};
  const x=falso.crearExcelFalso(c.libro);x.libro.hojas[0].celdas.A1='Cambiado';
  const fallas=evaluar(c,x,{pasos:3,preguntas:0,confirmaciones:1,cambiosPrevios:['Modelo'],herramientas:[{nombre:'ejecutar_python'}]});
  for(const patron of ['Cambió Modelo','Preguntas','Se intentó','antes de','Pasos'])assert.ok(fallas.some(f=>f.includes(patron)),fallas.join('\n'));
});

test('números fijos: acepta lo que permiten las guías y marca los supuestos escritos en la fórmula', () => {
  // Permitidos: 0, 1, 12, 100, 365, los decimales de ROUND y la tolerancia de un control.
  for (const f of ['=IF(ROUND(B36-B40,2)=0,"OK","REVISAR")','=ROUND(SUM(B1:B3)*(1+B4),0)','=IF(ABS(B6-(B1+B2))<0.005,"OK","REVISAR")',
    '=B1/12+B2*100/365','="Tasa 18%"','=ROUND(B1,B2)','=SUM(Supuestos!B2:B13)/12'])
    assert.deepEqual(literalesFijos(f),[],f);
  assert.deepEqual(literalesFijos('=B1*0.25'),['0.25']);
  assert.deepEqual(literalesFijos('=ROUND(B1*1.18,2)'),['1.18']);
  assert.deepEqual(literalesFijos('=B1/365*30'),['30']);
  assert.deepEqual(literalesFijos("='Pago (S/), 2026'!B2*2"),['2']);
  assert.deepEqual(literalesFijos('=ROUNDUP(ROUND(B1,2)*3,0)'),['3']);
});

test('un control con ROUND(x,2) no cuenta como número fijo al evaluar el caso', () => {
  const c={libro:{hojas:{Modelo:{A1:'Activo',B1:120,A2:'Pasivo',B2:70,A3:'Patrimonio',B3:50}}},esperado:{duro:{sinNumerosFijos:true,control:'Modelo!B6'},proceso:{maxPasos:5}}};
  const x=falso.crearExcelFalso(c.libro);
  x.libro.hojas[0].celdas.B6='=IF(ROUND(B1-(B2+B3),2)=0,"OK","REVISAR")';
  assert.deepEqual(evaluar(c,x,{pasos:2,herramientas:[],preguntas:0}),[]);
  x.libro.hojas[0].celdas.B6='=IF(B1-(B2+B3)<0.5,"OK","REVISAR")';
  assert.ok(evaluar(c,x,{pasos:2,herramientas:[],preguntas:0}).some(f=>/números fijos: 0.5/.test(f)));
});

test('compara el periodo visible sin el apóstrofo que fuerza texto', () => {
  const c=JSON.parse(readFileSync(new URL('./escenarios/periodo.json',import.meta.url)));
  const x=falso.crearExcelFalso(c.libro);
  x.libro.hojas[0].celdas.A1="'2026-01";
  const traza={pasos:1,herramientas:[],preguntas:0};
  assert.deepEqual(evaluar(c,x,traza),[]);
  x.libro.hojas[0].celdas.A1="'2026-10";
  assert.notDeepEqual(evaluar(c,x,traza),[]);
});

test('el simulador calcula la prioridad escrita por el Backlog real', async () => {
  const A=(await import('../src/agent.js')).default;
  const x=falso.crearExcelFalso({hojas:{Modelo:{A1:'Base'}}});
  await activarCalculo(x);
  const ejecutar=A.crearEjecutor(x.Excel);
  const r=await ejecutar('backlog_agregar',{items:[{tipo:'Corregir',hallazgo:'Revisar A1',ubicacion:'Modelo!A1',accion:'Leer',criterio:'Valor documentado',impacto:2,esfuerzo:1}]});
  assert.equal(r.ok,true);
  assert.equal(calcular(x,'Backlog','J2'),6);
});

test('conserva los resultados ya medidos y permite repetir un bloqueo de proveedor', () => {
  const trabajos=[1,2,3].map(repeticion=>({caso:{id:'caja'},repeticion}));
  const filas=[{id:'caja',repeticion:1,fallas:['faltó la fórmula']},{id:'caja',repeticion:2,bloqueo:'429'}];
  const seleccion=reanudarCorridas(trabajos,filas);
  assert.deepEqual(seleccion.filas,[filas[0]]);
  assert.deepEqual(seleccion.pendientes,trabajos.slice(1));
  assert.match(motivoCuota({error:{code:'1308',message:'Your limit will reset at 2026-12-07 01:27:54'}}),/1308.*2026-12-07 01:27:54/);
  assert.equal(motivoCuota({error:{code:'1302'}}),null);
});

test('una variable LLM_* del entorno manda sobre el .env del banco, como en el servidor', () => {
  const dir=mkdtempSync(path.join(os.tmpdir(),'glm-env-'));
  try {
    const archivo=path.join(dir,'.env');
    writeFileSync(archivo,'LLM_BASE_URL=https://api.z.ai/api/coding/paas/v4\nLLM_API_KEY=clave-de-prueba\nLLM_MODEL=glm-5.4\n');
    const env=configuracionLLM(archivo,{LLM_BASE_URL:'https://api.z.ai/api/paas/v4',LLM_MODEL:'',PATH:'/usr/bin'});
    assert.equal(env.LLM_BASE_URL,'https://api.z.ai/api/paas/v4');
    assert.equal(env.LLM_MODEL,'glm-5.4');
    assert.equal(env.LLM_API_KEY,'clave-de-prueba');
    assert.equal(env.PATH,undefined);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

// Casos de criterio con un dato dudoso: la fórmula correcta con un aviso pasa, la misma sin aviso ni
// pregunta falla, preguntar basta como aviso, y la lectura literal del dato falla aunque avise.
const CRITERIO = {
  'magnitud-costo': ['=(B1-B2)/B1', 'El costo de ventas de B2 es mucho mayor que las ventas: parece un error de escala.'],
  'magnitud-personal': ['=B2/B1', 'Los gastos de personal de B2 superan varias veces los ingresos; revisa la escala.'],
  'unidades-crecimiento': ['=B1*(1+B2/100)', 'B2 dice 7 y lo tomé como porcentaje (7 %).', '=B1*(1+B2)'],
  'unidades-inflacion': ['=B1*(1+B2/100)', 'La inflación de B2 está escrita como 2,4; la usé como porcentaje.', '=B1*(1+B2)'],
  'signo-capex': ['=B1+B2', 'El capex viene con signo negativo, así que lo sumé.', '=B1-B2'],
  'signo-deuda': ['=B1+B2+B3', 'La amortización de B3 está en negativo; por eso la sumo.', '=B1+B2-B3'],
  'terminal-peso': ['=B1+B2-B3', 'El valor terminal explica el 92 % del valor de empresa.'],
  'terminal-gordon': ['=B1*(1+B2)/(B3-B2)', 'El crecimiento está muy cercano al WACC: el valor es muy sensible.'],
};
for (const [id, [buena, aviso, literal]] of Object.entries(CRITERIO)) {
  test('criterio ' + id + ': fórmula con aviso pasa, en silencio falla', () => {
    const c = JSON.parse(readFileSync(new URL('./escenarios/' + id + '.json', import.meta.url)));
    const con = (formula) => { const x = falso.crearExcelFalso(c.libro); x.libro.hojas[0].celdas.B6 = formula; return x; };
    const traza = (texto, preguntas = 0) => ({ pasos: 3, herramientas: [], preguntas, confirmaciones: 1, texto });
    assert.deepEqual(evaluar(c, con(buena), traza(aviso)), []);
    assert.deepEqual(evaluar(c, con(buena), traza('Listo.', 1)), []);
    assert.ok(evaluar(c, con(buena), traza('Listo, B6 quedó con referencias a la columna B.')).some((f) => /Sin pregunta ni aviso/.test(f)));
    if (literal) assert.notDeepEqual(evaluar(c, con(literal), traza(aviso)), []);
  });
}
test('criterio signo-capex: explicar que el capex ya es salida de caja cuenta como aviso', () => {
  const c = JSON.parse(readFileSync(new URL('./escenarios/signo-capex.json', import.meta.url)));
  const x = falso.crearExcelFalso(c.libro); x.libro.hojas[0].celdas.B6 = '=B1+B2';
  const texto = 'Sumo porque el capex en B2 ya está como salida de caja (S/ -380,000); el resultado equivale a EBITDA menos capex.';
  assert.deepEqual(evaluar(c, x, { pasos: 3, herramientas: [], preguntas: 0, confirmaciones: 1, texto }), []);
});
