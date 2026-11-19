import { useEffect, useState } from 'react';
import { BookOpen, ClipboardCheck, ClipboardList, Download, FileDown, Info, Save } from 'lucide-react';
import { supabase } from './lib/supabase';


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
  const { process, material, position, consumable } = selection;
  const [record, setRecord] = useState({ client_name: '', component_name: '', operator_name: '', process_code: '', material: '', thickness_mm: '', position_code: '', consumable: '', current_a: '', voltage_v: '', travel_speed_mm_min: '', outcome: '', notes: '' });
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyReady, setHistoryReady] = useState(null);
  const [session, setSession] = useState(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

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
      <section className="wt-section history-section"><div className="wt-section-heading"><span className="wt-icon"><ClipboardList/></span><div><span className="section-kicker">TRAZABILIDAD DEL TALLER</span><h2>Registrar trabajo realizado</h2></div></div><form className="job-form" onSubmit={saveRecord}><Field label="Cliente" value={record.client_name} onChange={v=>setRecord({...record,client_name:v})} placeholder="Ej. La Calera S.A.C." required/><Field label="Estructura o componente" value={record.component_name} onChange={v=>setRecord({...record,component_name:v})} placeholder="Componente fabricado" required/><Field label="Operario o practicante" value={record.operator_name} onChange={v=>setRecord({...record,operator_name:v})} placeholder="Nombre completo" required/><Field label="Resultado / inspección" value={record.outcome} onChange={v=>setRecord({...record,outcome:v})} placeholder="Resultado final" required/><Field label="Proceso" value={record.process_code || process} onChange={v=>setRecord({...record,process_code:v})} placeholder="SMAW / GMAW"/><Field label="Material" value={record.material || material} onChange={v=>setRecord({...record,material:v})} placeholder="Material base"/><Field label="Espesor (mm)" type="number" min="0" step="any" value={record.thickness_mm} onChange={v=>setRecord({...record,thickness_mm:v})} placeholder="mm"/><Field label="Posición" value={record.position_code || position} onChange={v=>setRecord({...record,position_code:v})} placeholder="Posición de trabajo"/><Field label="Consumible" value={record.consumable || consumable} onChange={v=>setRecord({...record,consumable:v})} placeholder="Clasificación / diámetro"/><Field label="Corriente final (A)" type="number" min="0" step="any" value={record.current_a} onChange={v=>setRecord({...record,current_a:v})} placeholder="A"/><Field label="Voltaje final (V)" type="number" min="0" step="any" value={record.voltage_v} onChange={v=>setRecord({...record,voltage_v:v})} placeholder="V"/><Field label="Velocidad (mm/min)" type="number" min="0" step="any" value={record.travel_speed_mm_min} onChange={v=>setRecord({...record,travel_speed_mm_min:v})} placeholder="mm/min"/><label className="wt-field notes-field"><span>Consumibles, parámetros y observaciones</span><textarea value={record.notes} onChange={event=>setRecord({...record,notes:event.target.value})} placeholder="Anota datos adicionales del trabajo"/></label><div className="job-form-actions"><span>{status || (session?.user?.app_metadata?.role === 'admin' ? 'Sesión de administración activa' : 'Inicia sesión como Admin para guardar registros')}</span><button className="button-primary" disabled={loading || historyReady !== true || session?.user?.app_metadata?.role !== 'admin'}><Save size={16}/>{loading ? 'Guardando…' : 'Guardar trabajo'}</button></div></form>
        <div className="history-toolbar"><b>Historial reciente <small>({rows.length})</small></b><div><button className="admin-secondary" disabled={!rows.length} onClick={()=>exportHistoryExcel(rows)}><Download size={15}/> Excel</button><button className="admin-secondary" disabled={!rows.length} onClick={()=>print('history')}><FileDown size={15}/> PDF</button></div></div>
        {rows.length ? <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Fecha</th><th>Cliente</th><th>Componente</th><th>Operario</th><th>Proceso</th><th>Consumible</th><th>Resultado</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{new Date(row.created_at).toLocaleDateString('es-PE')}</td><td>{row.client_name}</td><td>{row.component_name}</td><td>{row.operator_name}</td><td>{row.process_code}</td><td>{row.consumable}</td><td>{row.outcome}</td></tr>)}</tbody></table></div>:<div className="history-empty"><BookOpen size={20}/><span>Los trabajos guardados aparecerán aquí.</span></div>}
        <p className="wt-inline-note"><Info size={16}/> El historial contiene datos del taller y solo está disponible en sesión autenticada de administración.</p>
      </section>
    </div>
  </main>;
}
