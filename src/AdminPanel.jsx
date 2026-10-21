import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ExternalLink, FilePlus2, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { safeExternalUrl, supabase } from './lib/supabase';

const emptyForm = { process_id: '', material_id: '', consumable_id: '', position_id: '', joint_type_id: '', thickness_min_mm: '', thickness_max_mm: '', current_min_a: '', current_max_a: '', voltage_min_v: '', voltage_max_v: '', polarity: '', shielding_gas: '', technique_notes: '', source_type: 'manufacturer_datasheet', source_title: '', source_publisher: '', source_edition: '', source_url: '' };

export default function AdminPanel({ onBack }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [catalogs, setCatalogs] = useState({});
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  const isAdmin = session?.user?.app_metadata?.role === 'admin';
  useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    Promise.all([
      Promise.all(['weld_processes', 'weld_materials', 'weld_consumables', 'weld_positions', 'weld_joint_types'].map(table => supabase.from(table).select('*').eq('active', true))),
      supabase.from('weld_recommendations').select('*, process:weld_processes(code), material:weld_materials(name), consumable:weld_consumables(classification,diameter_mm), position:weld_positions(code), joint:weld_joint_types(name), sources:weld_recommendation_sources(source:weld_sources(title,url))').order('updated_at', { ascending: false }),
    ]).then(([lists, recs]) => {
      if (!alive) return;
      const failed = lists.find(result => result.error) || recs;
      if (failed.error) { setMessage(failed.error.message); return; }
      setCatalogs(Object.fromEntries(['weld_processes', 'weld_materials', 'weld_consumables', 'weld_positions', 'weld_joint_types'].map((key, i) => [key, lists[i].data ?? []])));
      setRows(recs.data ?? []);
    }).catch(error => setMessage(error.message));
    return () => { alive = false; };
  }, [isAdmin]);

  async function signIn(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    const data = new FormData(event.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({ email: data.get('email'), password: data.get('password') });
    setMessage(error ? error.message : 'Acceso iniciado.'); setBusy(false);
  }

  async function addDraft(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const sourcePayload = { source_type: form.source_type, title: form.source_title, publisher: form.source_publisher, edition: form.source_edition || null, url: form.source_url, verified_at: new Date().toISOString().slice(0, 10), active: true };
      const { data: source, error: sourceError } = await supabase.from('weld_sources').insert(sourcePayload).select('id').single();
      if (sourceError) throw sourceError;
      const payload = Object.fromEntries(Object.entries(form).filter(([key]) => !key.startsWith('source_')));
      ['thickness_min_mm','thickness_max_mm','current_min_a','current_max_a','voltage_min_v','voltage_max_v'].forEach(key => { payload[key] = payload[key] === '' ? null : Number(payload[key]); });
      payload.status = 'draft';
      const { data: recommendation, error: recommendationError } = await supabase.from('weld_recommendations').insert(payload).select('id').single();
      if (recommendationError) throw recommendationError;
      const { error: linkError } = await supabase.from('weld_recommendation_sources').insert({ recommendation_id: recommendation.id, source_id: source.id });
      if (linkError) throw linkError;
      setMessage('Borrador y fuente guardados. Revisa la ficha; luego puedes publicar la recomendación.');
      setForm(emptyForm); setShowForm(false); await refreshRows();
    } catch (error) { setMessage(`No se guardó el borrador completo: ${error.message}`); }
    finally { setBusy(false); }
  }

  async function refreshRows() {
    const { data, error } = await supabase.from('weld_recommendations').select('*, process:weld_processes(code), material:weld_materials(name), consumable:weld_consumables(classification,diameter_mm), position:weld_positions(code), joint:weld_joint_types(name), sources:weld_recommendation_sources(source:weld_sources(title,url))').order('updated_at', { ascending: false });
    if (error) setMessage(error.message); else setRows(data ?? []);
  }

  async function publish(row) {
    if (!row.sources?.length || !row.sources.every(item => item.source?.title && safeExternalUrl(item.source?.url))) { setMessage('Agrega y revisa al menos una fuente con enlace web válido antes de publicar.'); return; }
    if (!window.confirm('¿Confirmas que verificaste estos valores contra la fuente técnica y que pueden aparecer como recomendación?')) return;
    const { error } = await supabase.from('weld_recommendations').update({ status: 'verified', verified_at: new Date().toISOString(), verified_by: session.user.email }).eq('id', row.id);
    setMessage(error ? error.message : 'Recomendación publicada.'); if (!error) refreshRows();
  }

  async function remove(row) {
    if (!window.confirm('¿Eliminar este registro y sus vínculos de fuente?')) return;
    const { error } = await supabase.from('weld_recommendations').delete().eq('id', row.id);
    setMessage(error ? error.message : 'Registro eliminado.'); if (!error) refreshRows();
  }

  if (loading) return <main className="admin-page"><p>Verificando acceso…</p></main>;
  if (!supabase) return <main className="admin-page"><button className="admin-back" onClick={onBack}><ArrowLeft size={16}/> Volver</button><h1>Administración</h1><p>Configura la conexión con Supabase para continuar.</p></main>;
  if (!session) return <main className="admin-page"><button className="admin-back" onClick={onBack}><ArrowLeft size={16}/> Volver</button><section className="admin-auth"><span className="admin-shield"><ShieldCheck/></span><span className="section-kicker">ÁREA RESTRINGIDA</span><h1>Administración</h1><p>Inicia sesión con la cuenta autorizada para gestionar fuentes y recomendaciones.</p><form onSubmit={signIn}><label>Correo<input name="email" type="email" required autoComplete="username"/></label><label>Contraseña<input name="password" type="password" required autoComplete="current-password"/></label><button className="button-primary" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button></form>{message && <p className="admin-message">{message}</p>}<small>Solo las cuentas autorizadas por el propietario del proyecto pueden administrar.</small></section></main>;
  if (!isAdmin) return <main className="admin-page"><button className="admin-back" onClick={onBack}><ArrowLeft size={16}/> Volver</button><section className="admin-auth"><span className="admin-shield"><ShieldCheck/></span><h1>Cuenta sin permisos de administración</h1><p>La sesión pertenece a <b>{session.user.email}</b>, pero no tiene el rol confiable de administrador.</p><p>El propietario de Supabase debe asignar <code>app_metadata.role = admin</code> desde un entorno seguro. Este sitio no permite que un usuario se otorgue ese permiso.</p><button className="admin-secondary" onClick={() => supabase.auth.signOut()}><LogOut size={16}/> Cerrar sesión</button></section></main>;

  const options = (key, label) => (catalogs[key] ?? []).filter(item => key !== 'weld_consumables' || !form.process_id || item.process_id === form.process_id).map(item => <option key={item.id} value={item.id}>{label(item)}</option>);
  const field = (label, key, type='text', required=true) => <label className="admin-field">{label}<input type={type} step={type === 'number' ? 'any' : undefined} required={required} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}/></label>;
  return <main className="admin-page"><div className="admin-dashboard"><div className="admin-heading"><div><span className="section-kicker">WELDTECH / CONTROL</span><h1>Administración técnica</h1><p>Gestiona recomendaciones con trazabilidad de su fuente.</p></div><div className="admin-actions"><button className="admin-secondary" onClick={onBack}><ArrowLeft size={15}/> Sitio</button><button className="admin-secondary" onClick={() => supabase.auth.signOut()}><LogOut size={15}/> Salir</button></div></div>{message && <p className="admin-message">{message}</p>}<div className="admin-toolbar"><span><b>{rows.length}</b> registros · los borradores no son visibles al público</span><button className="button-primary" onClick={() => setShowForm(!showForm)}><FilePlus2 size={16}/> Nueva recomendación</button></div>
    {showForm && <form className="admin-form" onSubmit={addDraft}><h2>Crear borrador documentado</h2><p>Se guardará como borrador; debe revisarse antes de publicarlo.</p><div className="admin-fields">
      <label className="admin-field">Proceso<select required value={form.process_id} onChange={e => setForm({...form, process_id:e.target.value, consumable_id:''})}><option value="">Selecciona</option>{options('weld_processes', x=>x.code)}</select></label>
      <label className="admin-field">Material<select required value={form.material_id} onChange={e=>setForm({...form,material_id:e.target.value})}><option value="">Selecciona</option>{options('weld_materials',x=>x.name)}</select></label>
      <label className="admin-field">Consumible<select required value={form.consumable_id} onChange={e=>setForm({...form,consumable_id:e.target.value})}><option value="">Selecciona</option>{options('weld_consumables',x=>`${x.classification} · ${x.diameter_mm ?? ''} mm`)}</select></label>
      <label className="admin-field">Posición<select required value={form.position_id} onChange={e=>setForm({...form,position_id:e.target.value})}><option value="">Selecciona</option>{options('weld_positions',x=>`${x.code} · ${x.name}`)}</select></label>
      <label className="admin-field">Junta<select required value={form.joint_type_id} onChange={e=>setForm({...form,joint_type_id:e.target.value})}><option value="">Selecciona</option>{options('weld_joint_types',x=>x.name)}</select></label>
      {field('Espesor mínimo (mm)','thickness_min_mm','number')}{field('Espesor máximo (mm)','thickness_max_mm','number')}{field('Corriente mínima (A)','current_min_a','number',false)}{field('Corriente máxima (A)','current_max_a','number',false)}{field('Voltaje mínimo (V)','voltage_min_v','number',false)}{field('Voltaje máximo (V)','voltage_max_v','number',false)}{field('Polaridad','polarity','text',false)}{field('Gas de protección','shielding_gas','text',false)}
      <label className="admin-field">Tipo de fuente<select value={form.source_type} onChange={e=>setForm({...form,source_type:e.target.value})}><option value="manufacturer_datasheet">Ficha de fabricante</option><option value="standard">Norma técnica</option><option value="procedure">Procedimiento de soldadura</option><option value="other">Otra fuente</option></select></label>
      {field('Título de ficha técnica','source_title')}{field('Fabricante / entidad','source_publisher')}{field('Edición o revisión','source_edition','text',false)}{field('Enlace de la fuente','source_url','url')}
      <label className="admin-field admin-notes">Notas de técnica<textarea value={form.technique_notes} onChange={e=>setForm({...form,technique_notes:e.target.value})}/></label>
    </div><div className="admin-form-actions"><button type="button" className="admin-secondary" onClick={()=>setShowForm(false)}>Cancelar</button><button className="button-primary" disabled={busy}>{busy?'Guardando…':'Guardar borrador y fuente'}</button></div></form>}
    <div className="admin-list">{rows.map(row=><article className="admin-row" key={row.id}><div className="admin-row-head"><span className={`status-chip ${row.status}`}>{row.status === 'verified' ? 'Verificada' : row.status === 'draft' ? 'Borrador' : row.status === 'project_reference' ? 'Matriz del proyecto' : 'Retirada'}</span><b>{row.process?.code} · {row.consumable?.classification}</b><span>{row.thickness_min_mm}–{row.thickness_max_mm} mm</span></div><p>{row.material?.name} · {row.position?.code} · {row.joint?.name} · {row.current_min_a ?? '—'}–{row.current_max_a ?? '—'} A</p><div className="admin-source-list">{(row.sources??[]).map((item,i)=>safeExternalUrl(item.source?.url)?<a key={i} href={safeExternalUrl(item.source.url)} target="_blank" rel="noreferrer">{item.source?.title||'Fuente'} <ExternalLink size={12}/></a>:<span key={i}>{item.source?.title||'Fuente'}{item.source?.document_reference ? ` · ${item.source.document_reference}` : ' · enlace no disponible'}</span>)}{!row.sources?.length&&<span>Sin fuente vinculada</span>}</div><div className="admin-row-actions">{row.status==='draft'&&<button className="admin-publish" onClick={()=>publish(row)}><Check size={14}/> Publicar verificada</button>}{row.status !== 'project_reference' && <button className="admin-delete" onClick={()=>remove(row)}><Trash2 size={14}/> Eliminar</button>}</div></article>)}{rows.length===0&&<div className="admin-empty"><FilePlus2/><h2>Aún no hay recomendaciones</h2><p>Añade una ficha técnica confiable para preparar el primer borrador. WeldTech no inventará rangos de soldadura.</p></div>}</div></div></main>;
}
