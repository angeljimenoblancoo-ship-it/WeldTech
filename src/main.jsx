import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Bot, ChevronDown, ChevronRight, Clock3, Database, FileText, Flame, Gauge, Info, Menu, MessageCircle, ScanSearch, Search, Send, ShieldCheck, SlidersHorizontal, Sparkles, X, Zap } from 'lucide-react';
import './styles.css';
import AdminPanel from './AdminPanel';
const WorkshopTools = lazy(() => import('./WorkshopTools'));
const InspectionGuide = lazy(() => import('./InspectionGuide'));
import { checkSupabaseConnection, findConsumableSpecification, findRecommendations, isSupabaseConfigured, loadWeldCatalogs, safeExternalUrl } from './lib/supabase';
const thicknesses = ['1.2 mm', '1.5 mm', '1/4″ · 6.35 mm', '3/8″ · 9.5 mm', '1/2″ · 12.7 mm'];
const safetyByProcess = {
  SMAW: [
    ['Portaelectrodos', 'Verifica que el aislamiento esté íntegro, sin grietas ni partes conductoras expuestas.'],
    ['Cables de soldadura', 'Inspecciona que no tengan cortes, empalmes deficientes ni conductores expuestos.'],
    ['Extracción de humos', 'Mantén ventilación adecuada o extracción localizada para evitar acumulación de humos.'],
    ['Humos del electrodo', 'Presta atención a los humos de revestimientos como E6011 y E7018.'],
    ['Protección personal', 'Usa careta con filtro adecuado, guantes de cuero, ropa resistente a chispas y calzado de seguridad.'],
    ['Riesgo de incendio', 'Retira materiales inflamables y mantén un extintor apropiado cerca del área.'],
    ['Conexión eléctrica', 'Comprueba las conexiones de la máquina y que el cable de retorno esté instalado correctamente.'],
  ],
  GMAW: [
    ['Mangueras de gas', 'Revisa que no tengan grietas, cortes ni conexiones flojas que puedan ocasionar fugas.'],
    ['Regulador y caudalímetro', 'Verifica su estado y funcionamiento para controlar el suministro del gas de protección.'],
    ['Cilindro de gas', 'Mantenlo vertical, asegurado y alejado de fuentes de calor y posibles golpes.'],
    ['Detección de fugas', 'Comprueba la estanqueidad con un detector apropiado; no uses una llama.'],
    ['Antorcha de soldadura', 'Revisa la boquilla, el difusor y el cuello para evitar obstrucciones.'],
    ['Extracción de humos', 'Usa ventilación adecuada o extracción localizada para controlar los humos.'],
    ['Protección personal', 'Usa careta, guantes, ropa de protección y calzado de seguridad adecuados.'],
    ['Seguridad eléctrica', 'Inspecciona cables, conexiones y el sistema de retorno de corriente.'],
  ],
};
const generalSafety = [
  'Mantén el área limpia, ordenada y libre de obstáculos.',
  'Evita soldar cerca de sustancias o materiales inflamables.',
  'Comprueba que las piezas estén bien sujetas antes de soldar.',
  'No trabajes en espacios confinados sin evaluación, autorización y controles específicos.',
  'Suspende el trabajo si detectas condiciones inseguras.',
];

function Brand({ onHome }) {
  return <button className="brand" onClick={onHome} aria-label="WeldTech, ir al inicio"><span className="brand-mark"><Flame size={22} strokeWidth={2.2}/></span><span><b>Weld<span>Tech</span></b><small>Parámetros de soldadura</small></span></button>;
}

function normalizeText(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function formatValue(value) {
  if (value == null) return '';
  const numeric = Number(value);
  return Number.isFinite(numeric) ? String(numeric) : value;
}

function getBotReply(prompt, context) {
  const text = normalizeText(prompt);
  const { processRecord, materialRecord, consumableRecord, thickness, jointRecord, positionRecord, recommendation } = context;
  const process = processRecord?.code;
  const consumable = consumableRecord?.classification;
  const selected = `Para tu selección actual: ${process ?? 'proceso pendiente'}${consumable ? ` con ${consumable}` : ''}, ${materialRecord?.name ?? 'material pendiente'}, ${thickness}, junta ${jointRecord?.name ?? 'pendiente'} y posición ${positionRecord?.code ?? 'pendiente'}.`;

  if (/^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|oe)(\b|!|\.)/.test(text)) {
    return '¡Hola! Soy WeldBot, el asistente de WeldTech. Te explico los procesos, filtros, consumibles y referencias. ¿Qué necesitas preparar?';
  }
  if (/(que puedes hacer|ayuda|como te uso|que sabes)/.test(text)) {
    return 'Puedo explicarte SMAW y GMAW, ayudarte a entender los filtros, describir consumibles y orientarte sobre normas y seguridad. También puedo explicar el resultado que muestra WeldTech. No invento amperajes: esos datos aparecen solo cuando existe una recomendación verificada con fuente.';
  }
  if (/(epp|proteccion personal|seguridad|casco|careta|guantes|respiracion|humo|incendio|quemadura)/.test(text)) {
    return 'Antes de soldar, sigue el procedimiento del taller y la evaluación de riesgos: usa careta con filtro adecuado, guantes y ropa resistente a chispas; protege a quienes estén cerca con cortinas, controla materiales combustibles y asegura ventilación apropiada. Para humos, espacios confinados o trabajos especiales, aplica las medidas específicas del centro de trabajo y consulta a la persona responsable de seguridad.';
  }
  if (/(defecto|porosidad|grieta|fisura|socav|salpicadura|falta de fusion|falta de penetracion)/.test(text)) {
    return 'Defectos como porosidad, grietas, socavación o falta de fusión pueden relacionarse con limpieza, consumible, preparación de junta, técnica, protección gaseosa o parámetros. La causa depende del caso: detén y evalúa la unión según el procedimiento de inspección aplicable; no corrijas cambiando valores al azar.';
  }
  if (/(6011|7018|electrodo|consumible|alambre|er70s)/.test(text)) {
    if (text.includes('6011')) return 'E6011 es una clasificación de electrodo revestido para SMAW. La compatibilidad, posición, polaridad y rango de corriente dependen de la ficha del fabricante y del procedimiento aprobado. Selecciona SMAW en los filtros para ver los consumibles disponibles.';
    if (text.includes('7018')) return 'E7018 es una clasificación de electrodo revestido de bajo hidrógeno para SMAW. Su almacenamiento y acondicionamiento deben seguir la ficha del fabricante y el procedimiento aplicable. WeldTech no supone un rango de corriente sin una fuente verificada.';
    if (text.includes('er70s')) return 'ER70S-6 es una clasificación común de alambre sólido para GMAW. El gas, diámetro, polaridad y rango de trabajo dependen de la ficha del producto, el equipo y el procedimiento. Selecciona GMAW para filtrar los alambres del catálogo.';
    return 'El consumible depende del proceso, material, espesor, posición, junta y requisitos del procedimiento. En Parámetros elige primero SMAW o GMAW; la lista muestra solo consumibles asociados al proceso. Confirma la selección con la ficha del fabricante.';
  }
  if (/(smaw|electrodo revestido)/.test(text)) {
    return 'SMAW es soldadura por arco con electrodo revestido. El electrodo aporta metal y su revestimiento genera protección durante la soldadura. En Parámetros, filtra el material, espesor, junta, posición y consumible; valida los valores con la ficha técnica y el WPS aplicable.';
  }
  if (/(gmaw|mig|mag|gas de proteccion)/.test(text)) {
    return 'GMAW utiliza un alambre continuo y gas de protección; MIG/MAG son nombres de uso común según el gas empleado. La mezcla de gas, diámetro, polaridad y parámetros deben corresponder al consumible, el equipo y el procedimiento. Puedes revisar las opciones disponibles seleccionando GMAW.';
  }
  if (/(amper|corriente|voltaje|tension|velocidad|parametro|cuanto|rango)/.test(text)) {
    if (!recommendation) return `${selected} Aún no hay una recomendación verificada para esta combinación. WeldTech no calcula ni estima valores: revisa la ficha exacta del consumible y el WPS aprobado, o consulta a personal calificado.`;
    const values = [
      recommendation.current_min_a != null ? `corriente ${recommendation.current_min_a}–${recommendation.current_max_a} A` : null,
      recommendation.voltage_min_v != null ? `voltaje ${recommendation.voltage_min_v}–${recommendation.voltage_max_v} V` : null,
      recommendation.polarity ? `polaridad ${recommendation.polarity}` : null,
      recommendation.shielding_gas ? `gas ${recommendation.shielding_gas}` : null,
    ].filter(Boolean);
    const sources = (recommendation.sources ?? []).map(entry => entry.source?.title).filter(Boolean);
    const projectReference = recommendation.status === 'project_reference';
    return `${selected} ${projectReference ? 'La matriz del documento propone' : 'La recomendación verificada registra'} ${values.join('; ') || 'sin valores de parámetro'}${sources.length ? `. Fuente: ${sources.join(', ')}.` : '.'}${projectReference ? ' Es una referencia preliminar: valídala con la ficha del fabricante y el WPS aplicable.' : ' Confirma que corresponde a tu equipo y procedimiento.'}`;
  }
  if (/(norma|aws|codigo|a5\.|d1\.)/.test(text)) {
    return 'En Normas encontrarás referencias de AWS D1.1 para soldadura estructural en acero, AWS A5.1 para electrodos SMAW y AWS A5.18 para consumibles GMAW, además de fichas de fabricantes. Verifica siempre la edición que exige tu proyecto; la página es una guía y no reemplaza el texto oficial.';
  }
  if (/(posicion|1f|2f|3f|4f|plana|horizontal|vertical|sobrecabeza)/.test(text)) {
    return 'La posición describe cómo se orienta la unión respecto al soldador y cambia la dificultad y las condiciones del procedimiento. En el catálogo, 1F es filete plano, 2F horizontal, 3F vertical y 4F sobrecabeza. Usa la posición real de trabajo y verifica que el consumible esté aprobado para ella.';
  }
  if (/(junta|filete|bisel|ranura|union)/.test(text)) {
    return 'En esta versión, el filtro Tipo de soldadura ofrece Soldadura en Filete. Verifica que esa geometría coincida con el diseño real de las piezas y el procedimiento aprobado.';
  }
  if (/(espesor|milimetro|mm|pulgada)/.test(text)) {
    return `El espesor debe corresponder al material real de la pieza. ${selected} La selección de espesor ayuda a filtrar referencias compatibles, pero no determina por sí sola el amperaje; también influyen consumible, posición, junta, equipo y procedimiento.`;
  }
  if (/(material|acero|inoxidable|aluminio)/.test(text)) {
    return 'El material debe identificarse por su especificación o grado, no solo por su apariencia. La compatibilidad con el consumible y el procedimiento depende de composición, espesor, junta y requisitos del trabajo. Si no conoces el grado, consulta planos, certificados o a personal técnico antes de soldar.';
  }
  if (/(resultado|seleccion|elegi|elegido|filtros|consultar|consulta|base de datos)/.test(text)) {
    return `${selected} Completa los filtros y pulsa “Consultar parámetros”. WeldTech muestra los valores de la matriz del proyecto cuando existe una coincidencia exacta e identifica que requieren validación; si no aparece, revisa la ficha del fabricante o el WPS.`;
  }
  return 'Puedo ayudarte con procesos SMAW/GMAW, consumibles E6011, E7018 y ER70S-6, filtros de espesor/junta/posición, normas AWS o seguridad básica. ¿Cuál de esos temas quieres revisar? Para un tema técnico específico, dime el proceso, consumible y condición que tienes.';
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
  const [consumableSpec, setConsumableSpec] = useState(null);
  const [queryStatus, setQueryStatus] = useState('idle');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const chatMessagesRef = useRef(null);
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
        const preferredProcess = data.weld_processes.find(row => row.id === process || row.code === process) ?? data.weld_processes.find(row => row.code === 'SMAW') ?? data.weld_processes[0];
        setProcess(current => data.weld_processes.some(row => row.id === current) ? current : (preferredProcess?.id ?? ''));
        setMaterial(current => current || data.weld_materials.find(row => /A36/i.test(`${row.name} ${row.standard ?? ''}`))?.id || data.weld_materials[0]?.id || '');
        setJoint(current => current || data.weld_joint_types.find(row => /filete/i.test(row.name))?.id || data.weld_joint_types[0]?.id || '');
        setPosition(current => current || data.weld_positions.find(row => row.code === '3F')?.id || data.weld_positions[0]?.id || '');
        setConsumable(current => {
          const selectedProcess = data.weld_processes.find(row => row.id === process || row.code === process) ?? preferredProcess;
          const existing = data.weld_consumables.find(row => row.id === current);
          return existing?.process_id === selectedProcess?.id
            ? current
            : (data.weld_consumables.find(row => row.process_id === selectedProcess?.id && row.code === 'E6011-1_8')?.id ?? data.weld_consumables.find(row => row.process_id === selectedProcess?.id)?.id ?? '');
        });
      })
      .catch(() => { if (active) setDatabaseStatus('error'); });
    return () => { active = false; };
  }, []);

  const processRecord = catalogs?.weld_processes.find(row => row.id === process);
  const isGmaw = processRecord?.code === 'GMAW';
  const materialRecord = catalogs?.weld_materials.find(row => row.id === material);
  const isA500 = /ASTM-A500/i.test(materialRecord?.code ?? '') || /ASTM A500/i.test(`${materialRecord?.name ?? ''} ${materialRecord?.standard ?? ''}`);
  const availableThicknesses = isA500 ? thicknesses.slice(0, 2) : thicknesses;
  useEffect(() => {
    if (isA500 && !availableThicknesses.includes(thickness)) {
      setThickness(availableThicknesses[0]);
      resetConsultation();
    }
  }, [isA500, thickness]);
  const consumableRecord = catalogs?.weld_consumables.find(row => row.id === consumable);
  const positionRecord = catalogs?.weld_positions.find(row => row.id === position);
  const jointRecord = catalogs?.weld_joint_types.find(row => row.id === joint);
  const processConsumables = catalogs?.weld_consumables.filter(row => row.process_id === process) ?? [];
  useEffect(() => {
    if (!catalogs || !process || !consumable || queryStatus !== 'idle' || consulted) return;
    let active = true;
    const thicknessMm = Number.parseFloat(thickness.match(/[\d.]+\s*mm/i)?.[0]);
    Promise.all([
      findRecommendations({ processId: process, materialId: material, consumableId: consumable, positionId: position, jointTypeId: joint, thicknessMm }),
      findConsumableSpecification(consumable),
    ]).then(([found, spec]) => {
        if (!active) return;
        setRecommendation(found);
        setConsumableSpec(spec);
        setQueryStatus(found ? (found.status === 'project_reference' ? 'project' : 'found') : spec ? 'specification' : 'empty');
      })
      .catch(() => { if (active) setQueryStatus('error'); });
    return () => { active = false; };
  }, [catalogs, process, material, consumable, position, joint, thickness, queryStatus, consulted]);
  useEffect(() => {
    if (chatOpen && chatMessagesRef.current) chatMessagesRef.current.scrollTo({ top: chatMessagesRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, chatOpen]);
  function resetConsultation() {
    setConsulted(false); setRecommendation(null); setConsumableSpec(null); setQueryStatus('idle');
  }
  function changeProcess(value) {
    const processId = catalogs?.weld_processes.find(row => row.id === value || row.code === value)?.id ?? value;
    setProcess(processId);
    setConsumable(catalogs?.weld_consumables.find(row => row.process_id === processId)?.id ?? '');
    resetConsultation();
  }
  async function consultParameters() {
    setConsulted(true); setQueryStatus('loading'); setRecommendation(null); setConsumableSpec(null);
    const thicknessMm = Number.parseFloat(thickness.match(/[\d.]+\s*mm/i)?.[0]);
    try {
      const [found, spec] = await Promise.all([
        findRecommendations({ processId: process, materialId: material, consumableId: consumable, positionId: position, jointTypeId: joint, thicknessMm }),
        findConsumableSpecification(consumable),
      ]);
      setRecommendation(found); setConsumableSpec(spec); setQueryStatus(found ? (found.status === 'project_reference' ? 'project' : 'found') : spec ? 'specification' : 'empty');
    } catch { setQueryStatus('error'); }
  }
  function askBot(e) {
    e?.preventDefault();
    const prompt = chatInput.trim();
    if (!prompt) return;
    const reply = getBotReply(prompt, { processRecord, materialRecord, consumableRecord, thickness, jointRecord, positionRecord, recommendation });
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
          {[['Inicio', <span className="nav-home">⌂</span>], ['Parámetros', <SlidersHorizontal size={17}/>], ['Normas', <FileText size={17}/>], ['Inspección', <ScanSearch size={17}/>], ['Taller', <Activity size={17}/>]].map(([label, icon]) => <button key={label} className={`nav-link ${page === label ? 'active' : ''}`} onClick={() => navigate(label)}>{icon}<span>{label}</span></button>)}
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
            <SelectField label="Proceso" icon={<Zap size={17}/>} value={process} options={(catalogs?.weld_processes ?? []).map(row => ({ value: row.id, label: row.code }))} onChange={value => { changeProcess(value); }} />
            <SelectField label="Material" icon={<Database size={17}/>} value={material} options={(catalogs?.weld_materials ?? []).map(row => ({ value: row.id, label: row.name }))} onChange={value => { setMaterial(value); resetConsultation(); }}/>
            <SelectField label="Espesor" icon={<Activity size={17}/>} value={thickness} options={availableThicknesses} onChange={value => { setThickness(value); resetConsultation(); }}/>
            <SelectField label="Tipo de soldadura" icon={<ChevronRight size={17}/>} value={joint} options={(catalogs?.weld_joint_types ?? []).filter(row => row.code === 'FILLET').map(row => ({ value: row.id, label: 'Soldadura en Filete' }))} onChange={value => { setJoint(value); resetConsultation(); }}/>
            <SelectField label="Posición" icon={<ArrowUpRight size={17}/>} value={position} options={(catalogs?.weld_positions ?? []).map(row => ({ value: row.id, label: `${row.code} · ${row.name}` }))} onChange={value => { setPosition(value); resetConsultation(); }}/>
            <SelectField label="Consumible" icon={<Flame size={17}/>} value={consumable} options={processConsumables.map(row => ({ value: row.id, label: `${row.classification} · ${row.diameter_mm ?? row.diameter_in ?? ''} mm${row.manufacturer ? ` · ${row.manufacturer}` : ''}` }))} onChange={value => { setConsumable(value); resetConsultation(); }}/>
          </div>
          <button className="button-primary submit-query" onClick={consultParameters} disabled={databaseStatus !== 'connected' || !process || !material || !joint || !position || !consumable}><Search size={18}/> Consultar parámetros <ArrowRight size={17}/></button>
          <div className="form-meta"><ShieldCheck size={14}/> Referencia técnica incluida <span/> Revisa la fuente y el procedimiento aplicable</div>
        </section>
        <section className="panel result-panel"><div className="panel-title result-title"><span className="panel-icon light"><FileText size={18}/></span><div><h2>{queryStatus === 'preview' || queryStatus === 'project' ? 'Parámetros recomendados' : 'Resultado de consulta'}</h2><small>{queryStatus === 'preview' ? 'Vista previa de ficha técnica; cambia con tus filtros' : queryStatus === 'project' ? 'Coincidencia con la matriz del documento del proyecto' : queryStatus === 'found' ? 'Recomendación con fuente verificada' : queryStatus === 'specification' ? 'Referencia del fabricante; no sustituye un WPS' : 'Los rangos aparecen cuando hay una coincidencia para tus filtros'}</small></div><span className="result-status"><span/> {queryStatus === 'preview' ? 'VISTA PREVIA' : queryStatus === 'project' ? 'PROPUESTA' : queryStatus === 'found' ? 'VERIFICADA' : queryStatus === 'specification' ? 'FICHA TÉCNICA' : queryStatus === 'loading' ? 'BUSCANDO' : 'SIN RESULTADO'}</span></div>
          <div className="result-content"><div className="result-summary"><div className="result-emblem"><Zap size={23}/></div><div className="summary-copy"><span>{processRecord?.code ?? 'Proceso'} <i>·</i> {consumableRecord?.classification ?? 'Consumible'}</span><b>{materialRecord?.standard ?? materialRecord?.name ?? 'Material'} <i/> {thickness}</b></div><span className="ref-code">{queryStatus === 'found' ? 'WT / VERIFIED' : queryStatus === 'project' ? 'WT / PROYECTO' : queryStatus === 'preview' ? 'WT / 01' : queryStatus === 'specification' ? 'REF / FABRICANTE' : 'WT / REF'}</span></div>
            {(queryStatus === 'found' || queryStatus === 'project') && recommendation ? <>
              <div className="metric-grid"><Metric icon={<Gauge size={18}/>} label="Corriente" value={recommendation.current_min_a != null ? `${formatValue(recommendation.current_min_a)}–${formatValue(recommendation.current_max_a)} A` : 'No registrada'} note={queryStatus === 'project' ? 'matriz de tu documento' : 'ficha verificada'}/><Metric icon={<Zap size={18}/>} label="Voltaje" value={recommendation.voltage_min_v != null ? `${formatValue(recommendation.voltage_min_v)}–${formatValue(recommendation.voltage_max_v)} V` : 'No registrado'} note="según la fuente"/><Metric icon={<Activity size={18}/>} label="Polaridad" value={recommendation.polarity ?? 'No registrada'} note="verificar equipo"/><Metric icon={<Flame size={18}/>} label={isGmaw ? 'Gas de protección' : 'Protección'} value={recommendation.shielding_gas ?? 'No aplica'} note={recommendation.gas_flow_min_l_min != null ? `${formatValue(recommendation.gas_flow_min_l_min)}–${formatValue(recommendation.gas_flow_max_l_min)} L/min` : isGmaw ? 'mezcla de referencia' : 'sin gas externo'}/></div>
              <div className="result-details"><div className="details-heading"><span className="details-icon"><BookOpen size={16}/></span><div><b>{queryStatus === 'project' ? 'Parámetros recomendados' : 'Fuente y condiciones'}</b><small>{queryStatus === 'project' ? 'Matriz del proyecto por espesor y posición · pendiente de validación técnica' : 'Vinculadas a este registro verificado'}</small></div></div><div className="detail-chips"><span><b>Tipo de soldadura</b>Soldadura en Filete</span><span><b>Posición</b>{positionRecord?.code}</span><span><b>Espesor</b>{recommendation.thickness_min_mm}–{recommendation.thickness_max_mm} mm</span></div><p>{recommendation.technique_notes || 'Consulta la fuente técnica vinculada y confirma que corresponde al procedimiento y equipo de trabajo.'}</p><div className="source-links">{(recommendation.sources ?? []).map((entry, i) => entry.source && (safeExternalUrl(entry.source.url) ? <a key={i} href={safeExternalUrl(entry.source.url)} target="_blank" rel="noreferrer"><BookOpen size={14}/>{entry.source.title}{entry.source.edition ? ` · ${entry.source.edition}` : ''}<ArrowUpRight size={13}/></a> : <span key={i}><BookOpen size={14}/>{entry.source.title}{entry.source.document_reference ? ` · ${entry.source.document_reference}` : ''}</span>))}</div></div>
            </> : (queryStatus === 'specification' || queryStatus === 'preview') && consumableSpec ? <>
              <section className="manufacturer-spec result-details"><div className="details-heading"><span className="details-icon"><BookOpen size={16}/></span><div><b>Fuente técnica de referencia</b><small>{consumableRecord?.classification} · {consumableRecord?.diameter_mm ?? '—'} mm · ficha del consumible</small></div></div><div className="detail-chips"><span><b>Tipo de soldadura</b>Soldadura en Filete</span><span><b>Posición</b>{positionRecord?.code}</span><span><b>Material</b>{materialRecord?.standard ?? materialRecord?.name}</span><span><b>Espesor</b>{thickness}</span></div>{(consumableSpec.current_min_a != null || consumableSpec.voltage_min_v != null || consumableSpec.polarity) && <div className="detail-chips consumable-parameters"><span><b>Corriente · ficha del fabricante</b>{consumableSpec.current_min_a != null ? `${formatValue(consumableSpec.current_min_a)}–${formatValue(consumableSpec.current_max_a)} A` : "No indicada"}</span><span><b>Voltaje · ficha del fabricante</b>{consumableSpec.voltage_min_v != null ? `${formatValue(consumableSpec.voltage_min_v)}–${formatValue(consumableSpec.voltage_max_v)} V` : "No indicado"}</span>{consumableSpec.polarity && <span><b>Polaridad</b>{consumableSpec.polarity}</span>}</div>}<p className="spec-context"><Info size={14}/><span> {isA500 ? 'ASTM A500 está habilitado para 1.2 y 1.5 mm. Aún no existe un rango de soldadura validado en la matriz para esta combinación; la ficha del consumible se muestra como referencia y no como parámetro recomendado. Revisa el WPS aplicable o consulta a personal calificado.' : 'No hay un rango específico de la matriz del proyecto para esta combinación. La ficha técnica identifica el consumible y sirve como fuente de consulta; sus rangos generales no se presentan como recomendación para este trabajo. Revisa el WPS aplicable o consulta a personal calificado.'}</span></p>{isA500 && (consumableSpec.current_ac_min_a != null || consumableSpec.current_dc_min_a != null) && <div className="detail-chips a500-consumable-reference"><span><b>Ficha del fabricante · AC</b>{consumableSpec.current_ac_min_a ?? '—'}–{consumableSpec.current_ac_max_a ?? '—'} A</span><span><b>Ficha del fabricante · DC</b>{consumableSpec.current_dc_min_a ?? '—'}–{consumableSpec.current_dc_max_a ?? '—'} A</span></div>}{isA500 && <p className="spec-context"><Info size={14}/><span>Estos rangos corresponden al electrodo indicado y son solo referencia del fabricante; no están validados como parámetros para ASTM A500, espesor, junta y WPS de este trabajo.</span></p>}<div className="source-links">{consumableSpec.source && safeExternalUrl(consumableSpec.source.url) && <a href={safeExternalUrl(consumableSpec.source.url)} target="_blank" rel="noreferrer"><BookOpen size={14}/>{consumableSpec.source.title} · {consumableSpec.source.publisher}<ArrowUpRight size={13}/></a>}{isGmaw && <a href="https://esab.com/it/eur_it/products-solutions/product/filler-metals/mild-steel/mig-wires-tig-rods-gmaw-gtaw/purus-46-cf/" target="_blank" rel="noreferrer"><BookOpen size={14}/>ESAB · mezcla de gas M21 para ER70S-6<ArrowUpRight size={13}/></a>}</div></section>
            </> : <div className={`no-recommendation ${queryStatus}`}><span><Info size={18}/></span><div><b>{queryStatus === 'loading' ? 'Buscando en recomendaciones verificadas…' : queryStatus === 'error' ? 'No se pudo completar la consulta' : consulted ? 'No hay coincidencia verificada para esta selección' : 'Completa los filtros y consulta la base técnica'}</b><small>{queryStatus === 'error' ? 'Inténtalo de nuevo en un momento.' : 'WeldTech no estima ni inventa valores. Revisa una ficha técnica del fabricante o consulta con personal calificado.'}</small>{queryStatus === 'empty' && <button onClick={() => navigate('Normas')}>Ver normas y fuentes <ArrowRight size={14}/></button>}</div></div>}
            <div className="result-caution"><Info size={16}/><p>Las recomendaciones no sustituyen un WPS aprobado, las instrucciones del fabricante ni el criterio de personal calificado.</p></div>
            {processRecord?.code && <ProcessSafetyRecommendations process={processRecord.code}/>}
          </div>
        </section>
      </div>
      <div className="below-note"><span className="note-line"/><span>Consulta referencias técnicas y valida cada procedimiento antes de soldar.</span><button onClick={() => navigate('Normas')}>Revisar referencias <ArrowRight size={14}/></button></div></div>
    </main>}

    {page === 'Normas' && <main className="inner-page standards-page">
      <section className="inner-banner standards-banner"><div className="banner-content"><span className="section-kicker">BIBLIOTECA TÉCNICA <i/></span><h1>Trabaja con fuentes.<br/><em>Consulta con confianza.</em></h1><p>Identifica las normas y documentos que respaldan los datos de WeldTech.</p></div><div className="banner-art standards-art"><span className="banner-orbit orbit-a"/><span className="banner-orbit orbit-b"/><BookOpen size={76}/><span className="banner-art-caption">REF / AWS</span></div></section>
      <div className="page-container standards-container"><div className="standards-intro"><div><span className="section-kicker">REFERENCIAS INCLUIDAS</span><h2>Una guía para ubicar cada fuente</h2></div><p>Las normas definen requisitos técnicos. La selección y aplicación correcta depende del alcance del trabajo y de la edición vigente.</p></div>
        <div className="standards-grid"><StandardCard code="AWS D1.1 / D1.1M:2025-AMD1" title="Soldadura estructural en acero" type="CÓDIGO DE SOLDADURA" text="Código AWS para soldadura de estructuras de acero. Revisa el alcance contractual y la edición que aplica al proyecto." icon={<ShieldCheck size={20}/>} number="01" href="https://cm.aws.org/standards-and-publications/codes-and-standards/d1-1/"/><StandardCard code="AWS D1.3 / D1.3M:2025" title="Soldadura de acero en lámina" type="CÓDIGO DE SOLDADURA" text="Requisitos para acero estructural en lámina y HSS tubulares con pared menor de 3 mm, dentro del alcance y límites del código." icon={<ShieldCheck size={20}/>} number="02" href="https://pubs.aws.org/p/2316/d13d13m2025-structural-welding-code-sheet-steel"/><StandardCard code="ASTM A500 / A500M-23" title="Tubería estructural de acero" type="ESPECIFICACIÓN DE MATERIAL" text="Especificación de tubería estructural de acero al carbono conformada en frío, soldada o sin costura, en formas redondas, cuadradas, rectangulares u otras." icon={<Database size={20}/>} number="03" href="https://store.astm.org/standards/a500/a500m.htm"/><StandardCard code="AWS A5.1 / A5.1M:2025" title="Electrodos revestidos SMAW" type="ESPECIFICACIÓN DE CONSUMIBLES" text="Clasificación y requisitos de electrodos revestidos de acero al carbono para el proceso SMAW." icon={<Zap size={20}/>} number="04" href="https://pubs.aws.org/p/2253/a51a51m2025-specification-for-carbon-steel-electrodes-for-shielded-metal-arc-welding"/><StandardCard code="AWS A5.18 / A5.18M:2025" title="Alambres para GMAW" type="ESPECIFICACIÓN DE CONSUMIBLES" text="Clasificación y requisitos de electrodos y varillas de acero al carbono para arco con gas de protección." icon={<Activity size={20}/>} number="05" href="https://pubs.aws.org/p/2292/a518a518m2025-specification-for-carbon-steel-electrodes-and-rods-for-gas-shielded-arc-welding"/><StandardCard code="FABRICANTE" title="Fichas técnicas del consumible" type="DOCUMENTACIÓN DE PRODUCTO" text="Consulta rangos, polaridad, gas, diámetro y condiciones de uso indicadas para el producto exacto." icon={<FileText size={20}/>} number="06"/></div>
        <section className="standards-note"><span className="standards-note-icon"><Info size={19}/></span><div><b>Confirma que el código corresponde a la forma del producto</b><p>ASTM A500 especifica tubería estructural. AWS D1.3 incluye acero en lámina de hasta 5 mm y HSS con pared menor de 3 mm; por ello podría aplicar a tubos A500 de 1.2 o 1.5 mm si se cumplen los demás requisitos de alcance y del contrato. Confirma el grado, la geometría y el WPS aplicable.</p><p>Una consulta de WeldTech no certifica una unión ni sustituye un procedimiento de soldadura aprobado, la supervisión técnica o la consulta de la norma completa.</p></div><button onClick={() => navigate('Parámetros')}>Ir a parámetros <ArrowRight size={15}/></button></section>
        <div className="standards-footer"><span><Clock3 size={14}/> Verifica siempre la edición vigente de cada norma.</span><span>WELDTECH · CENTRO DE REFERENCIAS</span></div>
      </div>
    </main>}

    {page === 'Inspección' && <Suspense fallback={<main className="inner-page"><div className="page-container">Cargando guía de inspección…</div></main>}><InspectionGuide onNavigate={navigate}/></Suspense>}

    {page === 'Taller' && <Suspense fallback={<main className="inner-page"><div className="page-container">Cargando herramientas del taller…</div></main>}><WorkshopTools selection={{
      process: processRecord?.code ?? '',
      material: materialRecord ? `${materialRecord.name}${materialRecord.standard ? ` · ${materialRecord.standard}` : ''}` : '',
      thickness,
      position: positionRecord ? `${positionRecord.code} · ${positionRecord.name}` : '',
      consumable: consumableRecord ? `${consumableRecord.classification}${consumableRecord.diameter_mm ? ` · ${consumableRecord.diameter_mm} mm` : ''}` : '',
      joint: jointRecord ? (jointRecord.code === 'FILLET' ? 'Soldadura en Filete' : jointRecord.name) : '',
      recommendation,
    }} /></Suspense>}

    <footer className="site-footer"><div className="footer-inner"><Brand onHome={() => navigate('Inicio')}/><span className="footer-copy">Información de referencia para preparar consultas de soldadura.</span><span className="footer-right">WELDTECH <i/> SOLDADURA CON CRITERIO</span></div></footer>

    <button className={`chat-fab ${chatOpen ? 'is-open' : ''}`} onClick={() => setChatOpen(!chatOpen)} aria-label={chatOpen ? 'Cerrar asistente' : 'Abrir asistente WeldBot'}>{chatOpen ? <X size={21}/> : <><MessageCircle size={19}/><span className="chat-fab-label">WeldBot</span></>}</button>
    {chatOpen && <section className="chat-panel" aria-label="Asistente WeldBot"><div className="chat-head"><div className="bot-avatar"><Bot size={19}/></div><div><b>WeldBot</b><small><span/> Asistente informativo</small></div><button onClick={() => setChatOpen(false)} aria-label="Cerrar"><X size={19}/></button></div><div className="chat-warning"><Info size={15}/> Orientación general; valida con ficha técnica y WPS.</div><div className="chat-messages" ref={chatMessagesRef} aria-live="polite" aria-relevant="additions text">{messages.map((m,i)=><div key={i} className={`chat-message ${m.from}`}>{m.from === 'bot' && <span className="message-avatar"><Bot size={15}/></span>}<p>{m.text}</p></div>)}</div><div className="suggestions"><button onClick={() => setChatInput('¿Qué diferencia hay entre SMAW y GMAW?')}>SMAW vs GMAW</button><button onClick={() => setChatInput('¿Qué EPP debo usar?')}>Seguridad</button><button onClick={() => setChatInput('¿Qué normas incluye WeldTech?')}>Normas</button></div><form className="chat-input" onSubmit={askBot}><input value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Escribe tu pregunta…" aria-label="Escribe tu pregunta"/><button type="submit" aria-label="Enviar" disabled={!chatInput.trim()}><Send size={18}/></button></form></section>}
  </div>;
}

function SelectField({ label, icon, value, options, onChange }) { return <label className="field"><span className="field-label"><i>{icon}</i>{label}</span><span className="select-wrap"><select value={value} onChange={e=>onChange(e.target.value)}>{options.map(o=>{const option=typeof o==='string'?{value:o,label:o}:o;return <option key={option.value} value={option.value}>{option.label}</option>;})}</select><ChevronDown size={15}/></span></label>; }
function Metric({ icon, label, value, note }) { return <div className="metric"><span className="metric-icon">{icon}</span><div><small>{label}</small><b>{value}</b><em>{note}</em></div></div>; }
function ProcessSafetyRecommendations({ process }) {
  const items = safetyByProcess[process];
  if (!items) return null;
  return <section className="process-safety-panel" aria-labelledby="process-safety-title">
    <div className="process-safety-heading"><span className="process-safety-icon"><ShieldCheck size={18}/></span><div><span className="section-kicker">PREVENCIÓN EN EL TALLER</span><h3 id="process-safety-title">Recomendaciones de seguridad según el proceso de soldadura</h3><p>Para el proceso <b>{process}</b> · se actualizan al cambiar el proceso.</p></div></div>
    <div className="process-safety-grid">{items.map(([title, text], index) => <article className="process-safety-item" key={title}><span>{String(index + 1).padStart(2,'0')}</span><div><b>{title}</b><p>{text}</p></div></article>)}</div>
    <div className="process-safety-general"><b>Recomendaciones generales</b><ul>{generalSafety.map(item => <li key={item}>{item}</li>)}</ul></div>
    <p className="process-safety-note"><Info size={14}/> Orientación preventiva. Aplica también el procedimiento, la evaluación de riesgos y las reglas de seguridad del taller.</p>
  </section>;
}
function StandardCard({ code, title, type, text, icon, number, href }) { return <article className="standard-card"><div className="standard-top"><span className="standard-icon">{icon}</span><span className="standard-number">{number}</span></div><span className="standard-type">{type}</span><h3>{title}</h3><b className="standard-code">{code}</b><p>{text}</p><div className="standard-bottom">{href?<a href={safeExternalUrl(href)} target="_blank" rel="noreferrer">VER EN AWS <ArrowUpRight size={14}/></a>:<span>CONSULTA FICHA DEL PRODUCTO</span>}<ArrowDownRight size={17}/></div></article>; }

createRoot(document.getElementById('root')).render(<App/>);







