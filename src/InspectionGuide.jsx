import { AlertTriangle, ArrowRight, BookOpen, Eye, Info, ScanSearch } from 'lucide-react';

const defects = [
  { id: 'porosity', title: 'Porosidad', label: 'Poros o cavidades visibles', description: 'Pequeños huecos redondos o agrupados en la superficie del cordón.', causes: 'Contaminación, humedad, protección gaseosa interrumpida o técnica inadecuada.', checks: ['Limpia y seca la junta; revisa pintura, aceite y óxido.', 'En GMAW revisa fugas, conexiones, corrientes de aire y gas según WPS/fabricante.', 'En SMAW comprueba almacenamiento del electrodo, especialmente E7018, según fabricante.'] },
  { id: 'undercut', title: 'Socavado', label: 'Surco en el borde del cordón', description: 'Una ranura queda junto al pie del cordón y reduce el espesor local del material.', causes: 'Puede asociarse con velocidad, ángulo, técnica o parámetros fuera del procedimiento.', checks: ['Examina ambos bordes con buena iluminación y confirma con el método de inspección aplicable.', 'Revisa ángulo de trabajo, avance y parámetros frente al WPS.', 'La aceptación y reparación dependen del código y los criterios del proyecto.'] },
  { id: 'lack-fusion', title: 'Falta de fusión', label: 'Unión incompleta con el metal base', description: 'El metal depositado parece no integrarse con una cara de la junta o con la pasada anterior.', causes: 'Preparación/acceso insuficiente, limpieza entre pasadas, técnica o energía inadecuada.', checks: ['Revisa preparación y limpieza de la junta, incluidos los flancos.', 'Comprueba ángulo y acceso del electrodo o antorcha.', 'La inspección visual no siempre detecta defectos internos; aplica el método requerido.'] },
  { id: 'crack', title: 'Grieta', label: 'Fisura lineal en el cordón o zona afectada', description: 'Indicación estrecha y alargada, que puede aparecer en el cordón, los bordes o el cráter.', causes: 'Puede relacionarse con restricciones, hidrógeno, secuencia, consumibles o condiciones térmicas.', checks: ['Detén y reporta la indicación; no la cubras con otra pasada.', 'Registra ubicación y extensión, y solicita evaluación según procedimiento.', 'La reparación debe estar autorizada y seguir el procedimiento aplicable.'] },
  { id: 'incomplete-penetration', title: 'Penetración incompleta', label: 'Falta de unión hasta la raíz', description: 'En una junta de ranura, la raíz no queda completamente unida a través del espesor previsto.', causes: 'Diseño o preparación de raíz, separación, acceso, secuencia o parámetros no conformes.', checks: ['Compara el bisel y la abertura de raíz con los planos y el WPS.', 'Revisa la secuencia y el acceso a la raíz.', 'Puede requerir inspección adicional; no se confirma solo por la cara visible.'] },
  { id: 'overlap', title: 'Solapamiento', label: 'Metal que sobresale sin fusionarse', description: 'El metal de soldadura rebasa el pie y queda apoyado sobre el material sin transición fundida.', causes: 'Puede asociarse con avance lento, deposición excesiva o ángulo/técnica inadecuados.', checks: ['Inspecciona si el borde del metal depositado se integra con el material.', 'Revisa avance, ángulo y tamaño del cordón con el WPS.', 'Solicita evaluación y reparación con el método aprobado.'] },
  { id: 'spatter', title: 'Salpicadura excesiva', label: 'Gotas adheridas alrededor del cordón', description: 'Partículas de metal dispersas se adhieren a la superficie cercana a la soldadura.', causes: 'Puede relacionarse con transferencia inestable, polaridad, consumible, gas o parámetros.', checks: ['Comprueba conexiones, polaridad, consumible y gas frente a la ficha/WPS.', 'Revisa estabilidad del arco y técnica de avance.', 'Retira salpicadura solo con método permitido y sin dañar el material.'] },
  { id: 'excessive-reinforcement', title: 'Refuerzo excesivo', label: 'Cordón demasiado alto o convexo', description: 'El metal depositado forma una corona marcada respecto a la superficie o perfil especificado.', causes: 'Puede deberse a deposición alta, velocidad de avance baja o técnica/secuencia inadecuadas.', checks: ['Compara perfil y dimensiones con planos, WPS y criterios de aceptación.', 'Revisa velocidad y deposición con el procedimiento autorizado.', 'No desbastes ni repares sin verificar los requisitos aplicables.'] },
];

function DefectSketch({ type, title }) {
  return <svg className="inspection-sketch" viewBox="0 0 320 118" role="img" aria-label={`Esquema ilustrativo de ${title}`}>
    <rect x="12" y="75" width="296" height="27" rx="3" fill="#dce6ed" stroke="#8fa3b3" strokeWidth="2"/>
    <path d="M36 75 Q77 70 105 45 Q128 25 160 24 Q192 25 215 45 Q243 70 284 75" fill="#f6a05c" stroke="#c96a2b" strokeWidth="3"/>
    <path d="M36 75 Q77 70 105 45 Q128 25 160 24 Q192 25 215 45 Q243 70 284 75" fill="none" stroke="#fff0df" strokeWidth="2" strokeDasharray="5 6"/>
    {type === 'porosity' && <g fill="#fff" stroke="#9c552e" strokeWidth="2"><circle cx="131" cy="48" r="6"/><circle cx="161" cy="37" r="5"/><circle cx="184" cy="50" r="7"/><circle cx="151" cy="59" r="4"/></g>}
    {type === 'undercut' && <path d="M66 70 Q76 69 85 69 L92 77 L64 77Z M228 77 L236 69 Q245 69 254 70 L256 77Z" fill="#f7fbfd" stroke="#b65b24" strokeWidth="2"/>}
    {type === 'lack-fusion' && <path d="M105 47 L119 54 L112 65 M215 47 L201 54 L208 65" fill="none" stroke="#983e31" strokeWidth="4" strokeLinecap="round"/>}
    {type === 'crack' && <path d="M161 26 L153 38 L164 46 L153 55 L161 64" fill="none" stroke="#7e2730" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>}
    {type === 'incomplete-penetration' && <path d="M137 99 L145 82 L155 75 M183 99 L175 82 L165 75" fill="none" stroke="#7b3b32" strokeWidth="3" strokeDasharray="4 3"/>}
    {type === 'overlap' && <path d="M58 75 Q63 61 84 62 Q101 63 113 72 L102 77 L58 77Z" fill="#f6a05c" stroke="#a95324" strokeWidth="2"/>}
    {type === 'spatter' && <g fill="#f18a3e" stroke="#a95a2c" strokeWidth="1.5"><circle cx="53" cy="43" r="5"/><circle cx="73" cy="25" r="3"/><circle cx="93" cy="54" r="4"/><circle cx="236" cy="27" r="4"/><circle cx="260" cy="47" r="5"/><circle cx="280" cy="34" r="3"/></g>}
    {type === 'excessive-reinforcement' && <path d="M100 46 Q123 11 160 10 Q197 11 220 46" fill="#f6a05c" stroke="#bd5b22" strokeWidth="3"/>}
    <text x="160" y="114" textAnchor="middle" fill="#6a7f90" fontSize="9" fontFamily="sans-serif">VISTA ESQUEMÁTICA · NO A ESCALA</text>
  </svg>;
}

export default function InspectionGuide({ onNavigate }) {
  return <main className="inner-page inspection-page">
    <section className="inner-banner inspection-banner"><div className="banner-content"><span className="section-kicker">GUÍA DE BOLSILLO <i/></span><h1>Identifica el defecto.<br/><em>Revisa con criterio.</em></h1><p>Apoyo visual para reconocer indicaciones comunes y decidir qué revisar en el taller.</p></div><div className="banner-art"><span className="banner-orbit orbit-a"/><span className="banner-orbit orbit-b"/><ScanSearch size={76}/><span className="banner-art-caption">INSPECCIÓN / 05</span></div></section>
    <div className="page-container inspection-container">
      <div className="inspection-intro"><span className="inspection-intro-icon"><Eye size={20}/></span><div><b>Referencia visual, no dictamen de aceptación</b><p>Los dibujos son esquemas didácticos. Una indicación requiere evaluación conforme al plano, WPS, código, criterios del proyecto y método de inspección aplicable. La inspección visual no detecta todos los defectos internos.</p></div></div>
      <div className="inspection-grid">{defects.map(defect => <article className="inspection-card" key={defect.id}>
        <DefectSketch type={defect.id} title={defect.title}/>
        <div className="inspection-card-body"><span className="inspection-label"><AlertTriangle size={14}/>{defect.label}</span><h2>{defect.title}</h2><p>{defect.description}</p><div className="inspection-detail"><b>Posibles causas</b><p>{defect.causes}</p></div><div className="inspection-detail"><b>Qué revisar</b><ul>{defect.checks.map(check => <li key={check}>{check}</li>)}</ul></div></div>
      </article>)}</div>
      <section className="inspection-note"><span><Info size={18}/></span><div><b>¿Encontraste una indicación?</b><p>Documenta su ubicación y extensión, conserva la trazabilidad y comunícala a la persona responsable de inspección. No cambies parámetros ni repares sin autorización.</p></div><button onClick={() => onNavigate('Normas')}>Ver referencias <ArrowRight size={15}/></button></section>
      <div className="inspection-footer"><BookOpen size={15}/> Guía informativa para SMAW y GMAW · valida siempre los requisitos específicos del trabajo.</div>
    </div>
  </main>;
}
