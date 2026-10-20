import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Bot, ChevronDown, ChevronRight, Clock3, Database, FileText, Flame, Gauge, Info, Menu, MessageCircle, Search, Send, ShieldCheck, SlidersHorizontal, Sparkles, X, Zap } from 'lucide-react';
import './styles.css';
import AdminPanel from './AdminPanel';
import { checkSupabaseConnection, findVerifiedRecommendations, isSupabaseConfigured, loadWeldCatalogs, safeExternalUrl } from './lib/supabase';
const thicknesses = ['1.2 mm', '1.5 mm', '2.0 mm', '1/4″ · 6.35 mm', '3/8″ · 9.5 mm', '1/2″ · 12.7 mm'];

function Brand({ onHome }) {
  return <button className="brand" onClick={onHome} aria-label="WeldTech, ir al inicio"><span className="brand-mark"><Flame size={22} strokeWidth={2.2}/></span><span><b>Weld<span>Tech</span></b><small>Parámetros de soldadura</small></span></button>;
}

function App() {
  const [page, setPage] = useState('Inicio');
  const [catalogs, setCatalogs] = useState(null);
  const [process, setProcess] = useState('');
  const [material, setMaterial] = useState('');
  const [thickness, setThickness] = useState(thicknesses[4]);
  const [joint, setJoint] = useState('');
  const [position, setPosition] = useState('');
  const [consumable, setConsumable] = useState('');
  const [consulted, setConsulted] = useState(false);
  const [recommendation, setRecommendation] = useState(null);
  const [queryStatus, setQueryStatus] = useState('idle');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([{ from: 'bot', text: '¡Hola! Soy WeldBot. Puedo ayudarte a navegar la consulta y explicar los datos que aparecen. ¿Qué necesitas saber?' }]);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [databaseStatus, setDatabaseStatus] = useState(isSupabaseConfigured ? 'checking' : 'not-configured');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    Promise.all([checkSupabaseConnection(), loadWeldCatalogs()])
      .then(([, data]) => {
        if (!active) return;
        setCatalogs(data); setDatabaseStatus('connected');
        const preferredProcess = data.weld_processes.find(row => row.id === process || row.code === process) ?? data.weld_processes[0];
        setProcess(current => data.weld_processes.some(row => row.id === current) ? current : (preferredProcess?.id ?? ''));
        setMaterial(current => current || data.weld_materials[0]?.id || '');
        setJoint(current => current || data.weld_joint_types[0]?.id || '');
        setPosition(current => current || data.weld_positions[0]?.id || '');
        setConsumable(current => {
          const selectedProcess = data.weld_processes.find(row => row.id === process || row.code === process) ?? preferredProcess;
          const existing = data.weld_consumables.find(row => row.id === current);
          return existing?.process_id === selectedProcess?.id
            ? current
            : (data.weld_consumables.find(row => row.process_id === selectedProcess?.id)?.id ?? '');
        });
      })
      .catch(() => { if (active) setDatabaseStatus('error'); });
    return () => { active = false; };
  }, []);

  const processRecord = catalogs?.weld_processes.find(row => row.id === process);
  const materialRecord = catalogs?.weld_materials.find(row => row.id === material);
  const consumableRecord = catalogs?.weld_consumables.find(row => row.id === consumable);
  const positionRecord = catalogs?.weld_positions.find(row => row.id === position);
  const jointRecord = catalogs?.weld_joint_types.find(row => row.id === joint);
  const processConsumables = catalogs?.weld_consumables.filter(row => row.process_id === process) ?? [];
  function changeProcess(value) {
    const processId = catalogs?.weld_processes.find(row => row.id === value || row.code === value)?.id ?? value;
    setProcess(processId);
    setConsumable(catalogs?.weld_consumables.find(row => row.process_id === processId)?.id ?? '');
    setConsulted(false); setRecommendation(null);
  }
  async function consultParameters() {
    setConsulted(true); setQueryStatus('loading'); setRecommendation(null);
    const thicknessMm = Number.parseFloat(thickness.match(/[\d.]+\s*mm/i)?.[0]);
    try {
      const found = await findVerifiedRecommendations({ processId: process, materialId: material, consumableId: consumable, positionId: position, jointTypeId: joint, thicknessMm });
      setRecommendation(found); setQueryStatus(found ? 'found' : 'empty');
    } catch { setQueryStatus('error'); }
  }
  function askBot(e) {
    e?.preventDefault();
    const prompt = chatInput.trim();
    if (!prompt) return;
    const lower = prompt.toLowerCase();
    let reply = 'Puedo orientarte sobre cómo usar los filtros, los procesos SMAW y GMAW, los consumibles o las referencias técnicas. Para recomendar valores de trabajo, usa la consulta de parámetros y valida el resultado con la ficha del fabricante.';
    if (lower.includes('6011') || lower.includes('7018') || lower.includes('electrodo')) reply = 'E6011 y E7018 son consumibles SMAW incluidos en la propuesta inicial. La página filtra el rango de corriente por espesor y posición. El rango final debe contrastarse con la ficha técnica del electrodo y las condiciones reales.';
    else if (lower.includes('gmaw') || lower.includes('mig') || lower.includes('gas')) reply = 'GMAW usa alambre continuo y gas de protección. En WeldTech puedes filtrar los consumibles activos del catálogo. La mezcla de gas y sus parámetros dependen del fabricante, el equipo y las condiciones del trabajo.';
    else if (lower.includes('norma') || lower.includes('aws')) reply = 'En Normas encontrarás AWS D1.1 para soldadura estructural de acero, AWS A5.1 para electrodos SMAW y AWS A5.18 para alambres GMAW, junto con fichas técnicas de fabricantes.';
    else if (lower.includes('parámetro') || lower.includes('parametro') || lower.includes('corriente') || lower.includes('amper')) reply = recommendation ? `La base de datos tiene una recomendación verificada para la selección actual: ${recommendation.current_min_a ?? '—'}–${recommendation.current_max_a ?? '—'} A. Revisa las fuentes que aparecen en la ficha y confirma el procedimiento aplicable.` : 'Aún no hay una recomendación verificada guardada para esas condiciones. WeldTech no calcula valores estimados; consulta la ficha del fabricante o contacta a personal calificado.';
    setMessages(prev => [...prev, { from: 'user', text: prompt }, { from: 'bot', text: reply }]);
    setChatInput('');
  }
  function navigate(next) { setPage(next); setMobileMenu(false); }

  if (page === 'Admin') return <AdminPanel onBack={() => navigate('Inicio')} />;

  return <div className="app-shell">
    <header className="topbar">
      <div className="nav-inner"><Brand onHome={() => navigate('Inicio')}/>
        <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Abrir navegación">{mobileMenu ? <X/> : <Menu/>}</button>
        <nav className={mobileMenu ? 'nav-links open' : 'nav-links'} aria-label="Navegación principal">
          {[['Inicio', <span className="nav-home">⌂</span>], ['Parámetros', <SlidersHorizontal size={17}/>], ['Normas', <FileText size={17}/>]].map(([label, icon]) => <button key={label} className={`nav-link ${page === label ? 'active' : ''}`} onClick={() => navigate(label)}>{icon}<span>{label}</span></button>)}
        </nav>
        <button className="admin-link" title="Administración" onClick={() => navigate('Admin')}><span className="admin-dot"/><span>Admin</span></button>
      </div>
    </header>

    {page === 'Inicio' && <>
      <section className="hero">
        <div className="hero-photo"/>
        <div className="hero-glow"/>
        <div className="hero-content">
          <div className="eyebrow"><span/> TU HERRAMIENTA DE CONSULTA</div>
          <h1>Parámetros de soldadura,<br/>con criterio <em>y precisión.</em></h1>
          <p>Encuentra una guía de trabajo según el proceso, material, espesor, junta y posición de soldadura.</p>
          <button className="button-primary" onClick={() => navigate('Parámetros')}><Search size={18}/> Consultar parámetros <ArrowRight size={17}/></button>
          <div className="hero-proof"><span><ShieldCheck size={15}/> Datos organizados por proceso</span><i/> <span><BookOpen size={15}/> Referencias técnicas</span></div>
        </div>
        <div className="hero-floating"><div className="float-head"><span className="mini-spark"><Sparkles size={14}/></span> FICHA DE CONSULTA <span className="live-dot"/></div><div className="float-process"><span className="process-icon"><Zap size={18}/></span><b>Consulta guiada</b><span className="float-tag">CON FUENTE</span></div><div className="float-line"><span>Proceso</span><b>SMAW · GMAW</b></div><div className="float-line"><span>Condiciones</span><b>Material · junta · posición</b></div><div className="float-range"><span>Resultados</span><strong>Verificados <small>✓</small></strong></div><div className="float-foot"><Info size={13}/> Solo se publican datos con fuente</div></div>
        <div className="hero-counter"><b>01</b><span>/ 03</span><div/></div>
      </section>
      <main className="home-main">
        <section className="intro-row"><div><span className="section-kicker">DISEÑADA PARA EL TALLER</span><h2>Una consulta más clara.<br/><em>Un trabajo mejor preparado.</em></h2></div><p>WeldTech reúne información útil para preparar un proceso de soldadura y consultar parámetros de referencia, con sus límites y fuentes a la vista.</p></section>
        <section className="feature-grid">
          <button className="feature-card" onClick={() => navigate('Parámetros')}><span className="feature-icon orange"><Search size={21}/></span><span className="feature-copy"><b>Consulta guiada</b><small>Elige las condiciones del trabajo y revisa la recomendación.</small></span><ArrowUpRight className="feature-arrow" size={18}/></button>
          <button className="feature-card" onClick={() => navigate('Parámetros')}><span className="feature-icon blue"><Database size={20}/></span><span className="feature-copy"><b>Parámetros ordenados</b><small>Información organizada por proceso y consumible.</small></span><ArrowUpRight className="feature-arrow" size={18}/></button>
          <button className="feature-card" onClick={() => navigate('Normas')}><span className="feature-icon pale"><BookOpen size={20}/></span><span className="feature-copy"><b>Normas y referencias</b><small>Consulta códigos y especificaciones técnicas.</small></span><ArrowUpRight className="feature-arrow" size={18}/></button>
        </section>
        <section className="process-section"><div className="section-heading"><div><span className="section-kicker">EXPLORA POR PROCESO</span><h2>¿Qué proceso vas a realizar?</h2></div><span className="heading-note"><span className="heading-bar"/> Selecciona para iniciar una consulta</span></div><div className="process-grid">
          <button className="process-card smaw" onClick={() => { changeProcess('SMAW'); navigate('Parámetros'); }}><div className="process-visual smaw-visual"><span className="weld-mark"><Zap size={30}/></span><small>01 / ARCO ELÉCTRICO</small></div><div className="process-info"><span className="process-letter">S</span><div><b>SMAW</b><small>Electrodo revestido</small></div><span className="round-arrow"><ArrowUpRight size={18}/></span></div></button>
          <button className="process-card gmaw" onClick={() => { changeProcess('GMAW'); navigate('Parámetros'); }}><div className="process-visual gmaw-visual"><span className="weld-mark"><Activity size={30}/></span><small>02 / ALAMBRE CONTINUO</small></div><div className="process-info"><span className="process-letter">G</span><div><b>GMAW</b><small>Gas de protección · MIG/MAG</small></div><span className="round-arrow"><ArrowUpRight size={18}/></span></div></button>
        </div></section>
        <section className="trust-strip"><div><span className="trust-icon"><Info size={17}/></span><span><b>Información de referencia</b><small>Los parámetros deben verificarse con el fabricante, el procedimiento aprobado y las condiciones de aplicación.</small></span></div><button onClick={() => navigate('Normas')}>Ver normas y fuentes <ArrowRight size={15}/></button></section>
      </main>
    </>}

    {page === 'Parámetros' && <main className="inner-page">
      <section className="inner-banner params-banner"><div className="banner-content"><span className="section-kicker">CONSULTA DE PARÁMETROS <i/></span><h1>Prepara tu trabajo.<br/><em>Consulta una referencia.</em></h1><p>Completa las condiciones de soldadura para revisar los parámetros disponibles.</p></div><div className="banner-art"><span className="banner-orbit orbit-a"/><span className="banner-orbit orbit-b"/><Zap size={80}/><span className="banner-art-caption">WELD / 01</span></div></section>
      <div className="page-container"><div className="params-layout">
        <section className="panel filter-panel"><div className="panel-title"><span className="panel-icon"><SlidersHorizontal size={18}/></span><div><h2>Datos del trabajo</h2><small>Define las condiciones de tu consulta</small></div><span className="step-pill">PASO 01</span></div>
          <div className="filter-form">
            <SelectField label="Proceso" icon={<Zap size={17}/>} value={process} options={(catalogs?.weld_processes ?? []).map(row => ({ value: row.id, label: row.code }))} onChange={changeProcess}/>
            <SelectField label="Material" icon={<Database size={17}/>} value={material} options={(catalogs?.weld_materials ?? []).map(row => ({ value: row.id, label: row.name }))} onChange={value => { setMaterial(value); setConsulted(false); setRecommendation(null); }}/>
            <SelectField label="Espesor" icon={<Activity size={17}/>} value={thickness} options={thicknesses} onChange={value => { setThickness(value); setConsulted(false); setRecommendation(null); }}/>
            <SelectField label="Tipo de junta" icon={<ChevronRight size={17}/>} value={joint} options={(catalogs?.weld_joint_types ?? []).map(row => ({ value: row.id, label: row.name }))} onChange={value => { setJoint(value); setConsulted(false); setRecommendation(null); }}/>
            <SelectField label="Posición" icon={<ArrowUpRight size={17}/>} value={position} options={(catalogs?.weld_positions ?? []).map(row => ({ value: row.id, label: `${row.code} · ${row.name}` }))} onChange={value => { setPosition(value); setConsulted(false); setRecommendation(null); }}/>
            <SelectField label="Consumible" icon={<Flame size={17}/>} value={consumable} options={processConsumables.map(row => ({ value: row.id, label: `${row.classification} · ${row.diameter_mm ?? row.diameter_in ?? ''} mm` }))} onChange={value => { setConsumable(value); setConsulted(false); setRecommendation(null); }}/>
          </div>
          <button className="button-primary submit-query" onClick={consultParameters} disabled={databaseStatus !== 'connected' || !process || !material || !joint || !position || !consumable}><Search size={18}/> Consultar parámetros <ArrowRight size={17}/></button>
          <div className="form-meta"><ShieldCheck size={14}/> Búsqueda de datos verificados <span/> Fuente técnica incluida</div>
        </section>
        <section className="panel result-panel"><div className="panel-title result-title"><span className="panel-icon light"><FileText size={18}/></span><div><h2>Resultado de consulta</h2><small>{queryStatus === 'found' ? 'Recomendación con fuente verificada' : 'Los rangos aparecen solo si hay una coincidencia verificada'}</small></div><span className="result-status"><span/> {queryStatus === 'found' ? 'VERIFICADA' : queryStatus === 'loading' ? 'BUSCANDO' : 'SIN RESULTADO'}</span></div>
          <div className="result-content"><div className="result-summary"><div className="result-emblem"><Zap size={23}/></div><div className="summary-copy"><span>{processRecord?.code ?? 'Proceso'} <i>·</i> {consumableRecord?.classification ?? 'Consumible'}</span><b>{materialRecord?.standard ?? materialRecord?.name ?? 'Material'} <i/> {thickness}</b></div><span className="ref-code">{queryStatus === 'found' ? 'WT / VERIFIED' : 'WT / REF'}</span></div>
            {queryStatus === 'found' && recommendation ? <>
              <div className="metric-grid"><Metric icon={<Gauge size={18}/>} label="Corriente" value={recommendation.current_min_a != null ? `${recommendation.current_min_a}–${recommendation.current_max_a} A` : 'No registrada'} note="ficha verificada"/><Metric icon={<Zap size={18}/>} label="Voltaje" value={recommendation.voltage_min_v != null ? `${recommendation.voltage_min_v}–${recommendation.voltage_max_v} V` : 'No registrado'} note="según la fuente"/><Metric icon={<Activity size={18}/>} label="Polaridad" value={recommendation.polarity ?? 'No registrada'} note="verificar equipo"/><Metric icon={<Flame size={18}/>} label="Protección" value={recommendation.shielding_gas ?? 'No registrada'} note="según ficha técnica"/></div>
              <div className="result-details"><div className="details-heading"><span className="details-icon"><BookOpen size={16}/></span><div><b>Fuente y condiciones</b><small>Vinculadas a este registro verificado</small></div></div><div className="detail-chips"><span><b>Junta</b>{jointRecord?.name}</span><span><b>Posición</b>{positionRecord?.code}</span><span><b>Espesor</b>{recommendation.thickness_min_mm}–{recommendation.thickness_max_mm} mm</span></div><p>{recommendation.technique_notes || 'Consulta la fuente técnica vinculada y confirma que corresponde al procedimiento y equipo de trabajo.'}</p><div className="source-links">{(recommendation.sources ?? []).map((entry, i) => entry.source && safeExternalUrl(entry.source.url) && <a key={i} href={safeExternalUrl(entry.source.url)} target="_blank" rel="noreferrer"><BookOpen size={14}/>{entry.source.title}{entry.source.edition ? ` · ${entry.source.edition}` : ''}<ArrowUpRight size={13}/></a>)}</div></div>
            </> : <div className={`no-recommendation ${queryStatus}`}><span><Info size={18}/></span><div><b>{queryStatus === 'loading' ? 'Buscando en recomendaciones verificadas…' : queryStatus === 'error' ? 'No se pudo completar la consulta' : consulted ? 'No hay coincidencia verificada para esta selección' : 'Completa los filtros y consulta la base técnica'}</b><small>{queryStatus === 'error' ? 'Inténtalo de nuevo en un momento.' : 'WeldTech no estima ni inventa valores. Revisa una ficha técnica del fabricante o consulta con personal calificado.'}</small>{queryStatus === 'empty' && <button onClick={() => navigate('Normas')}>Ver normas y fuentes <ArrowRight size={14}/></button>}</div></div>}
            <div className="result-caution"><Info size={16}/><p>Las recomendaciones no sustituyen un WPS aprobado, las instrucciones del fabricante ni el criterio de personal calificado.</p></div>
          </div>
        </section>
      </div>
      <div className="below-note"><span className="note-line"/><span>Consulta referencias técnicas y valida cada procedimiento antes de soldar.</span><button onClick={() => navigate('Normas')}>Revisar referencias <ArrowRight size={14}/></button></div></div>
    </main>}

    {page === 'Normas' && <main className="inner-page standards-page">
      <section className="inner-banner standards-banner"><div className="banner-content"><span className="section-kicker">BIBLIOTECA TÉCNICA <i/></span><h1>Trabaja con fuentes.<br/><em>Consulta con confianza.</em></h1><p>Identifica las normas y documentos que respaldan los datos de WeldTech.</p></div><div className="banner-art standards-art"><span className="banner-orbit orbit-a"/><span className="banner-orbit orbit-b"/><BookOpen size={76}/><span className="banner-art-caption">REF / AWS</span></div></section>
      <div className="page-container standards-container"><div className="standards-intro"><div><span className="section-kicker">REFERENCIAS INCLUIDAS</span><h2>Una guía para ubicar cada fuente</h2></div><p>Las normas definen requisitos técnicos. La selección y aplicación correcta depende del alcance del trabajo y de la edición vigente.</p></div>
        <div className="standards-grid"><StandardCard code="AWS D1.1 / D1.1M:2025-AMD1" title="Soldadura estructural en acero" type="CÓDIGO DE SOLDADURA" text="Código AWS para soldadura de estructuras de acero. Revisa el alcance contractual y la edición que aplica al proyecto." icon={<ShieldCheck size={20}/>} number="01" href="https://cm.aws.org/standards-and-publications/codes-and-standards/d1-1/"/><StandardCard code="AWS A5.1 / A5.1M:2025" title="Electrodos revestidos SMAW" type="ESPECIFICACIÓN DE CONSUMIBLES" text="Clasificación y requisitos de electrodos revestidos de acero al carbono para el proceso SMAW." icon={<Zap size={20}/>} number="02" href="https://pubs.aws.org/p/2253/a51a51m2025-specification-for-carbon-steel-electrodes-for-shielded-metal-arc-welding"/><StandardCard code="AWS A5.18 / A5.18M:2025" title="Alambres para GMAW" type="ESPECIFICACIÓN DE CONSUMIBLES" text="Clasificación y requisitos de electrodos y varillas de acero al carbono para arco con gas de protección." icon={<Activity size={20}/>} number="03" href="https://pubs.aws.org/p/2292/a518a518m2025-specification-for-carbon-steel-electrodes-and-rods-for-gas-shielded-arc-welding"/><StandardCard code="FABRICANTE" title="Fichas técnicas del consumible" type="DOCUMENTACIÓN DE PRODUCTO" text="Consulta rangos, polaridad, gas, diámetro y condiciones de uso indicadas para el producto exacto." icon={<FileText size={20}/>} number="04"/></div>
        <section className="standards-note"><span className="standards-note-icon"><Info size={19}/></span><div><b>Usa la edición y la ficha correctas para tu trabajo</b><p>Una consulta de WeldTech no certifica una unión ni sustituye un procedimiento de soldadura aprobado, la supervisión técnica o la consulta de la norma completa.</p></div><button onClick={() => navigate('Parámetros')}>Ir a parámetros <ArrowRight size={15}/></button></section>
        <div className="standards-footer"><span><Clock3 size={14}/> Verifica siempre la edición vigente de cada norma.</span><span>WELDTECH · CENTRO DE REFERENCIAS</span></div>
      </div>
    </main>}

    <footer className="site-footer"><div className="footer-inner"><Brand onHome={() => navigate('Inicio')}/><span className="footer-copy">Información de referencia para preparar consultas de soldadura.</span><span className="footer-right">WELDTECH <i/> SOLDADURA CON CRITERIO</span></div></footer>

    <button className={`chat-fab ${chatOpen ? 'is-open' : ''}`} onClick={() => setChatOpen(!chatOpen)} aria-label={chatOpen ? 'Cerrar asistente' : 'Abrir asistente WeldBot'}>{chatOpen ? <X size={21}/> : <><MessageCircle size={19}/><span className="chat-fab-label">WeldBot</span></>}</button>
    {chatOpen && <section className="chat-panel" aria-label="Asistente WeldBot"><div className="chat-head"><div className="bot-avatar"><Bot size={19}/></div><div><b>WeldBot</b><small><span/> Asistente informativo</small></div><button onClick={() => setChatOpen(false)} aria-label="Cerrar"><X size={17}/></button></div><div className="chat-warning"><Info size={13}/> No reemplaza fichas técnicas ni un procedimiento aprobado.</div><div className="chat-messages">{messages.map((m,i)=><div key={i} className={`chat-message ${m.from}`}>{m.from === 'bot' && <span className="message-avatar"><Bot size={13}/></span>}<p>{m.text}</p></div>)}</div><div className="suggestions"><button onClick={() => setChatInput('¿Qué diferencia hay entre SMAW y GMAW?')}>SMAW vs GMAW</button><button onClick={() => setChatInput('¿Qué normas incluye WeldTech?')}>Normas incluidas</button></div><form className="chat-input" onSubmit={askBot}><input value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Escribe tu pregunta…" aria-label="Escribe tu pregunta"/><button type="submit" aria-label="Enviar"><Send size={16}/></button></form></section>}
  </div>;
}

function SelectField({ label, icon, value, options, onChange }) { return <label className="field"><span className="field-label"><i>{icon}</i>{label}</span><span className="select-wrap"><select value={value} onChange={e=>onChange(e.target.value)}>{options.map(o=>{const option=typeof o==='string'?{value:o,label:o}:o;return <option key={option.value} value={option.value}>{option.label}</option>;})}</select><ChevronDown size={15}/></span></label>; }
function Metric({ icon, label, value, note }) { return <div className="metric"><span className="metric-icon">{icon}</span><div><small>{label}</small><b>{value}</b><em>{note}</em></div></div>; }
function StandardCard({ code, title, type, text, icon, number, href }) { return <article className="standard-card"><div className="standard-top"><span className="standard-icon">{icon}</span><span className="standard-number">{number}</span></div><span className="standard-type">{type}</span><h3>{title}</h3><b className="standard-code">{code}</b><p>{text}</p><div className="standard-bottom">{href?<a href={safeExternalUrl(href)} target="_blank" rel="noreferrer">VER EN AWS <ArrowUpRight size={14}/></a>:<span>CONSULTA FICHA DEL PRODUCTO</span>}<ArrowDownRight size={17}/></div></article>; }

createRoot(document.getElementById('root')).render(<App/>);







