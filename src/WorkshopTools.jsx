import { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, BookOpen, Check, ClipboardCheck, ClipboardList, Download, FileDown, FileText, Gauge, Info, Printer, Save, ShieldCheck, Wind, Wrench } from 'lucide-react';
import { supabase } from './lib/supabase';

const defectGuide = [
  { title: 'Porosidad', cause: 'Contaminación, humedad o protección gaseosa deficiente.', actions: ['Detén el trabajo e inspecciona la zona y la limpieza de bordes.', 'En GMAW, verifica fugas, conexiones y el caudal indicado por el WPS/fabricante.', 'En SMAW, confirma almacenamiento y acondicionamiento del E7018 según fabricante.'] },
  { title: 'Socavado', cause: 'Puede relacionarse con ángulo, velocidad de avance o energía.', actions: ['Revisa el ángulo de trabajo y la técnica de avance.', 'Compara corriente, voltaje y velocidad con el WPS aprobado.', 'Evalúa y repara solo con el método autorizado para el trabajo.'] },
  { title: 'Falta de fusión', cause: 'Puede deberse a preparación, limpieza, ángulo o parámetros incompatibles.', actions: ['Comprueba preparación de junta y limpieza entre pasadas.', 'Revisa ángulo de antorcha/electrodo y acceso a los flancos.', 'No aumentes parámetros al azar: confirma el WPS y los criterios de inspección.'] },
];

function Field({ label, value, onChange, type = 'text', placeholder = '', required = false, min, step }) {
  return <label className="wt-field"><span>{label}</span><input type={type} value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} required={required} min={min} step={step}/></label>;
}

function xmlEscape(value) { return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;'); }
function exportHistoryExcel(rows) {
  const cols = [['Fecha','created_at'],['Cliente','client_name'],['Componente','component_name'],['Operario','operator_name'],['Proceso','process_code'],['Material','material'],['Espesor (mm)','thickness_mm'],['Posición','position_code'],['Consumible','consumable'],['Corriente (A)','current_a'],['Voltaje (V)','voltage_v'],['Velocidad (mm/min)','travel_speed_mm_min'],['Aporte térmico (kJ/mm)','heat_input_kj_mm'],['Resultado','outcome'],['Notas','notes']];
  const cell = (value, header = false) => `<Cell${header ? ' ss:StyleID="header"' : ''}><Data ss:Type="String">${xmlEscape(value)}</Data></Cell>`;
  const tableRows = [cols.map(([label]) => cell(label, true)).join(''), ...rows.map(row => cols.map(([, key]) => cell(key === 'created_at' ? new Date(row[key]).toLocaleString('es-PE') : row[key])).join(''))];
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#112A43" ss:Pattern="Solid"/></Style></Styles><Worksheet ss:Name="Historial"><Table>${tableRows.map(row => `<Row>${row}</Row>`).join('')}</Table></Worksheet></Workbook>`;
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'historial-soldadura.xls'; link.click(); URL.revokeObjectURL(url);
}

export default function WorkshopTools({ selection }) {
  const { process, material, thickness, position, consumable, joint, recommendation } = selection;
  const [voltage, setVoltage] = useState('');
  const [current, setCurrent] = useState('');
  const [travelSpeed, setTravelSpeed] = useState('');
  const [efficiency, setEfficiency] = useState('');
  const [safety, setSafety] = useState({});
  const [record, setRecord] = useState({ client_name: '', component_name: '', operator_name: '', process_code: '', material: '', thickness_mm: '', position_code: '', consumable: '', current_a: '', voltage_v: '', travel_speed_mm_min: '', outcome: '', notes: '' });
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyReady, setHistoryReady] = useState(null);
  const [session, setSession] = useState(null);
  const [wpsValues, setWpsValues] = useState({ fillPasses: '', capPasses: '', preheatC: '', interpassMaxC: '', technique: '' });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  const heatInput = useMemo(() => {
    const amps = Number(current), volts = Number(voltage), speed = Number(travelSpeed), eta = Number(efficiency);
    if (!(amps > 0 && volts > 0 && speed > 0)) return null;
    const arcEnergy = volts * amps * 60 / (speed * 1000);
    return { arcEnergy, corrected: eta > 0 && eta <= 1 ? arcEnergy * eta : null };
  }, [current, voltage, travelSpeed, efficiency]);

  useEffect(() => {
    if (recommendation?.current_min_a != null && recommendation?.current_max_a != null) setCurrent(String(Math.round((Number(recommendation.current_min_a) + Number(recommendation.current_max_a)) / 2)));
    else setCurrent('');
    if (recommendation?.voltage_min_v != null && recommendation?.voltage_max_v != null) setVoltage(String(Math.round((Number(recommendation.voltage_min_v) + Number(recommendation.voltage_max_v)) / 2)));
    else setVoltage('');
  }, [recommendation]);

  const refresh = async () => {
    if (!supabase) { setHistoryReady(false); return; }
    if (session?.user?.app_metadata?.role !== 'admin') return;
    const { data, error } = await supabase.from('weld_job_records').select('*').order('created_at', { ascending: false }).limit(500);
    if (error) { setHistoryReady(false); setStatus('El historial no está disponible por ahora. Revisa la configuración con administración del taller.'); return; }
    setHistoryReady(true);
    setRows(data ?? []);
  };
  useEffect(() => { refresh(); }, [session]);

  function print(mode) {
    document.body.dataset.weldPrint = mode;
    window.print();
    window.setTimeout(() => { delete document.body.dataset.weldPrint; }, 1000);
  }

  const processSafety = process === 'GMAW'
    ? ['Verificar estanqueidad de mangueras y conexiones de gas.', 'Revisar regulador, cilindro asegurado y estado de válvulas.', 'Asegurar ventilación y revisar el riesgo de desplazamiento de oxígeno.']
    : ['Verificar aislamiento y estado del portaelectrodos y cables.', 'Asegurar extracción de humos y ventilación adecuadas.', 'Manejar E6011/E7018 según almacenamiento y ficha del fabricante.'];

  async function saveRecord(event) {
    event.preventDefault(); setLoading(true); setStatus('');
    if (!session?.user?.app_metadata?.role || session.user.app_metadata.role !== 'admin') { setStatus('Inicia sesión con la cuenta autorizada desde Admin para guardar y consultar registros.'); setLoading(false); return; }
    if (!historyReady) { setStatus('El historial no está disponible por ahora. Revisa la configuración con administración del taller.'); setLoading(false); return; }
    const payload = {
      ...record,
      process_code: record.process_code || process,
      material: record.material || material,
      thickness_mm: record.thickness_mm ? Number(record.thickness_mm) : null,
      position_code: record.position_code || position,
      consumable: record.consumable || consumable,
      current_a: record.current_a ? Number(record.current_a) : null,
      voltage_v: record.voltage_v ? Number(record.voltage_v) : null,
      travel_speed_mm_min: record.travel_speed_mm_min ? Number(record.travel_speed_mm_min) : null,
      heat_input_kj_mm: heatInput?.corrected ?? null,
      created_by: session.user.id,
    };
    try {
      const { error } = await supabase.from('weld_job_records').insert(payload);
      if (error) throw error;
      setStatus('Trabajo registrado en el historial.');
      setRecord({ client_name: '', component_name: '', operator_name: '', process_code: '', material: '', thickness_mm: '', position_code: '', consumable: '', current_a: '', voltage_v: '', travel_speed_mm_min: '', outcome: '', notes: '' });
      await refresh();
    } catch { setStatus('No se pudo guardar el trabajo. Revisa la sesión y vuelve a intentar.'); }
    finally { setLoading(false); }
  }

  return <main className="inner-page workshop-page">
    <section className="inner-banner workshop-banner"><div className="banner-content"><span className="section-kicker">HERRAMIENTAS DEL TALLER <i/></span><h1>Prepara, registra<br/><em>y revisa tu trabajo.</em></h1><p>Apoyos prácticos para planificar y documentar. Los valores de soldadura deben validarse con el procedimiento aprobado.</p></div><div className="banner-art"><span className="banner-orbit orbit-a"/><span className="banner-orbit orbit-b"/><ClipboardCheck size={74}/><span className="banner-art-caption">TALLER / 04</span></div></section>
    <div className="page-container workshop-container">
      <section className="wt-section"><div className="wt-section-heading"><span className="wt-icon"><FileText/></span><div><span className="section-kicker">FORMATO DE PREPARACIÓN</span><h2>Ficha preliminar de soldadura</h2></div><button className="admin-secondary" onClick={() => print('wps')}><Printer size={16}/> Guardar como PDF</button></div>
        <div className="wps-sheet"><div className="wps-heading"><div><b>WeldTech</b><span>FICHA DE REFERENCIA · VALIDAR CON EL WPS APLICABLE</span></div><span>WPS / BORRADOR</span></div><div className="wps-grid">
          <div><small>Material base</small><b>{material || 'Selecciona en Parámetros'}</b></div><div><small>Proceso</small><b>{process || 'Pendiente'}</b></div><div><small>Rango de espesor</small><b>{thickness || 'Pendiente'}</b></div><div><small>Tipo de soldadura</small><b>{joint || 'Pendiente'}</b></div><div><small>Posición</small><b>{position || 'Pendiente'}</b></div><div><small>Consumible</small><b>{consumable || 'Pendiente'}</b></div>
        </div><div className="wps-data-grid"><div><b>Secuencia de pasadas · completar desde WPS aprobado</b><label className="wps-input">Relleno (pasadas)<input className="wps-edit" type="number" min="1" step="1" value={wpsValues.fillPasses} onChange={e=>setWpsValues({...wpsValues,fillPasses:e.target.value})} placeholder="No especificado"/></label><label className="wps-input">Acabado (pasadas)<input className="wps-edit" type="number" min="1" step="1" value={wpsValues.capPasses} onChange={e=>setWpsValues({...wpsValues,capPasses:e.target.value})} placeholder="No especificado"/></label></div><div><b>Temperaturas · completar desde WPS aprobado</b><label className="wps-input">Precalentamiento (°C)<input className="wps-edit" type="number" step="any" value={wpsValues.preheatC} onChange={e=>setWpsValues({...wpsValues,preheatC:e.target.value})} placeholder="No especificado"/></label><label className="wps-input">Máximo interpaso (°C)<input className="wps-edit" type="number" step="any" value={wpsValues.interpassMaxC} onChange={e=>setWpsValues({...wpsValues,interpassMaxC:e.target.value})} placeholder="No especificado"/></label></div><div><b>Técnica de avance</b><label className="wps-input"><span>Selección del WPS</span><select className="wps-edit" value={wpsValues.technique} onChange={e=>setWpsValues({...wpsValues,technique:e.target.value})}><option value="">Por definir en WPS</option><option>Cordón recto</option><option>Oscilación / tejido</option><option>Otra técnica indicada en WPS</option></select></label><span>{recommendation?.technique_notes || 'Sin indicación técnica vinculada a esta combinación.'}</span></div><div><b>Parámetros / protección</b><span>Corriente: {recommendation?.current_min_a != null ? `${recommendation.current_min_a}–${recommendation.current_max_a} A` : 'sin coincidencia'}</span><span>Voltaje: {recommendation?.voltage_min_v != null ? `${recommendation.voltage_min_v}–${recommendation.voltage_max_v} V` : 'sin coincidencia'}</span>{process === 'GMAW' && <span>Gas: {recommendation?.shielding_gas || 'Mezcla Ar/CO₂ 80/20 · referencia del proyecto; confirmar WPS/ficha'}</span>}</div></div><p className="wt-caution"><AlertTriangle size={16}/> Los campos de pasadas, precalentamiento, interpaso y técnica se completan desde el WPS aprobado. Este formato no califica el procedimiento ni sustituye un WPS/PQR autorizado.</p></div>
      </section>

      <section className="wt-section"><div className="wt-section-heading"><span className="wt-icon"><Gauge/></span><div><span className="section-kicker">CÁLCULO INTERACTIVO</span><h2>Aporte térmico</h2></div></div><div className="heat-layout"><div className="heat-form"><Field label="Corriente (A)" type="number" min="0" step="any" value={current} onChange={setCurrent} placeholder="Dato de máquina"/><Field label="Voltaje (V)" type="number" min="0" step="any" value={voltage} onChange={setVoltage} placeholder="Dato de máquina"/><Field label="Velocidad de avance (mm/min)" type="number" min="0" step="any" value={travelSpeed} onChange={setTravelSpeed} placeholder="Medida durante el trabajo"/><Field label="Eficiencia térmica (η, 0–1)" type="number" min="0" step="any" value={efficiency} onChange={setEfficiency} placeholder="Según código/WPS"/></div><div className="heat-result"><span className="heat-result-icon"><Activity/></span><div><small>ENERGÍA DE ARCO</small><b>{heatInput ? `${heatInput.arcEnergy.toFixed(2)} kJ/mm` : 'Ingresa corriente, voltaje y velocidad'}</b><small>APORTE TÉRMICO (con η)</small><b>{heatInput?.corrected != null ? `${heatInput.corrected.toFixed(2)} kJ/mm` : 'Completa η para aplicar el factor'}</b></div></div></div><p className="wt-inline-note"><Info size={16}/> Fórmula: Q = η × V × I × 60 / (1000 × velocidad). El factor η depende del código/procedimiento aplicable; compáralo con sus límites antes de decidir si es aceptable.</p></section>

      <section className="wt-section"><div className="wt-section-heading"><span className="wt-icon"><Wrench/></span><div><span className="section-kicker">GUÍA DE BOLSILLO</span><h2>Inspección visual rápida</h2></div></div><div className="defect-grid">{defectGuide.map(item => <article className="defect-card" key={item.title}><span className="defect-mark"><AlertTriangle size={18}/></span><h3>{item.title}</h3><p>{item.cause}</p><ul>{item.actions.map(action => <li key={action}>{action}</li>)}</ul></article>)}</div></section>

      <section className="wt-section"><div className="wt-section-heading"><span className="wt-icon"><ShieldCheck/></span><div><span className="section-kicker">ANTES DE SOLDAR</span><h2>Checklist de seguridad · {process || 'SMAW'}</h2></div></div><div className="safety-list">{processSafety.map((item,index) => <label key={item} className="safety-check"><input type="checkbox" checked={Boolean(safety[`${process}-${index}`])} onChange={event => setSafety({ ...safety, [`${process}-${index}`]: event.target.checked })}/><span className="check-box"><Check size={14}/></span><span>{item}</span></label>)}</div><p className="wt-inline-note"><Wind size={16}/> Completa las verificaciones aplicables al procedimiento y al análisis de riesgo del taller. Esta lista no sustituye la evaluación de seguridad.</p></section>

      <section className="wt-section history-section"><div className="wt-section-heading"><span className="wt-icon"><ClipboardList/></span><div><span className="section-kicker">TRAZABILIDAD DEL TALLER</span><h2>Registrar trabajo realizado</h2></div></div><form className="job-form" onSubmit={saveRecord}><Field label="Cliente" value={record.client_name} onChange={v=>setRecord({...record,client_name:v})} placeholder="Ej. La Calera S.A.C." required/><Field label="Estructura o componente" value={record.component_name} onChange={v=>setRecord({...record,component_name:v})} placeholder="Componente fabricado" required/><Field label="Operario o practicante" value={record.operator_name} onChange={v=>setRecord({...record,operator_name:v})} placeholder="Nombre completo" required/><Field label="Resultado / inspección" value={record.outcome} onChange={v=>setRecord({...record,outcome:v})} placeholder="Resultado final" required/><Field label="Proceso" value={record.process_code || process} onChange={v=>setRecord({...record,process_code:v})} placeholder="SMAW / GMAW"/><Field label="Material" value={record.material || material} onChange={v=>setRecord({...record,material:v})} placeholder="Material base"/><Field label="Espesor (mm)" type="number" min="0" step="any" value={record.thickness_mm} onChange={v=>setRecord({...record,thickness_mm:v})} placeholder="mm"/><Field label="Posición" value={record.position_code || position} onChange={v=>setRecord({...record,position_code:v})} placeholder="Posición de trabajo"/><Field label="Consumible" value={record.consumable || consumable} onChange={v=>setRecord({...record,consumable:v})} placeholder="Clasificación / diámetro"/><Field label="Corriente final (A)" type="number" min="0" step="any" value={record.current_a} onChange={v=>setRecord({...record,current_a:v})} placeholder="A"/><Field label="Voltaje final (V)" type="number" min="0" step="any" value={record.voltage_v} onChange={v=>setRecord({...record,voltage_v:v})} placeholder="V"/><Field label="Velocidad (mm/min)" type="number" min="0" step="any" value={record.travel_speed_mm_min} onChange={v=>setRecord({...record,travel_speed_mm_min:v})} placeholder="mm/min"/><label className="wt-field notes-field"><span>Consumibles, parámetros y observaciones</span><textarea value={record.notes} onChange={event=>setRecord({...record,notes:event.target.value})} placeholder="Anota datos adicionales del trabajo"/></label><div className="job-form-actions"><span>{status || (session?.user?.app_metadata?.role === 'admin' ? 'Sesión de administración activa' : 'Inicia sesión como Admin para guardar registros')}</span><button className="button-primary" disabled={loading || historyReady !== true || session?.user?.app_metadata?.role !== 'admin'}><Save size={16}/>{loading ? 'Guardando…' : 'Guardar trabajo'}</button></div></form>
        <div className="history-toolbar"><b>Historial reciente <small>({rows.length})</small></b><div><button className="admin-secondary" disabled={!rows.length} onClick={()=>exportHistoryExcel(rows)}><Download size={15}/> Excel</button><button className="admin-secondary" disabled={!rows.length} onClick={()=>print('history')}><FileDown size={15}/> PDF</button></div></div>
        {rows.length ? <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Fecha</th><th>Cliente</th><th>Componente</th><th>Operario</th><th>Proceso</th><th>Consumible</th><th>Resultado</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{new Date(row.created_at).toLocaleDateString('es-PE')}</td><td>{row.client_name}</td><td>{row.component_name}</td><td>{row.operator_name}</td><td>{row.process_code}</td><td>{row.consumable}</td><td>{row.outcome}</td></tr>)}</tbody></table></div>:<div className="history-empty"><BookOpen size={20}/><span>Los trabajos guardados aparecerán aquí.</span></div>}
        <p className="wt-inline-note"><Info size={16}/> El historial contiene datos del taller y solo está disponible en sesión autenticada de administración.</p>
      </section>
    </div>
  </main>;
}
