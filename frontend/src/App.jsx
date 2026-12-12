import React, { useEffect, useState } from 'react';
import { post } from './api.js';

const pages = ['inicio', 'consultor', 'analista'];
const consultationFormat = 'creceres-consultation';
const dataStartMarker = 'CRECERES_DATA_START';
const dataEndMarker = 'CRECERES_DATA_END';

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateBrief(brief) {
  if (!isText(brief.company) || !isText(brief.sector)) {
    throw Error('Introduce empresa y sector');
  }
}

function validateResearch(research) {
  if (
    !research ||
    !['external', 'demo'].includes(research.mode) ||
    !Array.isArray(research.questions) ||
    research.questions.length === 0 ||
    !Array.isArray(research.facts) ||
    !research.facts.every((fact) => fact && isText(fact.text) && isText(fact.source)) ||
    !Array.isArray(research.hypotheses) ||
    !research.hypotheses.every(isText) ||
    !research.questions.every((question) => question && isText(question.id) && isText(question.text)) ||
    new Set(research.questions.map((question) => question.id.trim())).size !== research.questions.length
  ) {
    throw Error('JSON de investigación no válido');
  }
}

function validatePlan(plan, company) {
  if (
    !plan ||
    !['external', 'demo'].includes(plan.mode) ||
    plan.company !== company ||
    !Array.isArray(plan.topics) ||
    plan.topics.length === 0 ||
    !plan.topics.every((topic) =>
      topic && isText(topic.key) && isText(topic.title) && isText(topic.reason) && isText(topic.example)
    ) ||
    new Set(plan.topics.map((topic) => topic.key.trim().toLowerCase())).size !== plan.topics.length ||
    !Array.isArray(plan.nextSteps) ||
    !plan.nextSteps.every(isText)
  ) {
    throw Error('JSON del esquema no válido o la empresa no coincide');
  }
}

function validateConsultation(consultation) {
  if (
    !consultation ||
    consultation.format !== consultationFormat ||
    consultation.version !== 1 ||
    !consultation.brief ||
    !consultation.research ||
    !consultation.answers
  ) {
    throw Error('El PDF no contiene una consulta exportada por CRECERES Consultor');
  }

  validateBrief(consultation.brief);
  validateResearch(consultation.research);

  const questionIds = consultation.research.questions.map((question) => question.id);
  const answerIds = Object.keys(consultation.answers);
  if (
    answerIds.length !== questionIds.length ||
    questionIds.some((id) => !isText(consultation.answers[id])) ||
    answerIds.some((id) => !questionIds.includes(id))
  ) {
    throw Error('La consulta del PDF no contiene todas las respuestas requeridas');
  }
}

function encodeConsultation(consultation) {
  const bytes = new TextEncoder().encode(JSON.stringify(consultation));
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function readConsultationPdf(file) {
  if (!file || (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf')) {
    throw Error('Selecciona un archivo PDF');
  }
  if (file.size === 0 || file.size > 20 * 1024 * 1024) {
    throw Error('El PDF está vacío o supera el límite de 20 MB');
  }

  const [pdfjs, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await loadingTask.promise;
    const pageTexts = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pageTexts.push(content.items.map((item) => ('str' in item ? item.str : '')).join(''));
    }

    const text = pageTexts.join('');
    const start = text.indexOf(dataStartMarker);
    const end = text.indexOf(dataEndMarker, start + dataStartMarker.length);
    if (start === -1 || end === -1) {
      throw Error('No se encontró la ficha importable. Usa un PDF exportado desde Consultor.');
    }

    const encoded = text
      .slice(start + dataStartMarker.length, end)
      .replace(/\s/g, '');
    if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      throw Error('Los datos de importación del PDF están dañados');
    }

    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const consultation = JSON.parse(new TextDecoder().decode(bytes));
    validateConsultation(consultation);
    return consultation;
  } finally {
    await loadingTask.destroy();
  }
}

function currentPage() {
  const hash = window.location.hash.slice(1);
  return pages.includes(hash) ? hash : 'inicio';
}

export default function App() {
  const [page, setPage] = useState(currentPage);
  const [brief, setBrief] = useState({ company: '', sector: '', website: '', context: '' });
  const [research, setResearch] = useState(null);
  const [answers, setAnswers] = useState({});
  const [plan, setPlan] = useState(null);
  const [prompt1, setPrompt1] = useState('');
  const [prompt2, setPrompt2] = useState('');
  const [raw1, setRaw1] = useState('');
  const [raw2, setRaw2] = useState('');
  const [overlaps, setOverlaps] = useState([]);
  const [speaker, setSpeaker] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [saved, setSaved] = useState(false);
  const [lockedBrief, setLockedBrief] = useState(null);
  const [consultationSource, setConsultationSource] = useState('');

  const interviewComplete = Boolean(
    research &&
    lockedBrief &&
    research.questions.every((question) => isText(answers[question.id]))
  );

  useEffect(() => {
    const syncPage = () => setPage(currentPage());
    window.addEventListener('hashchange', syncPage);
    return () => window.removeEventListener('hashchange', syncPage);
  }, []);

  async function run(action, label) {
    setBusy(true);
    setBusyAction(label);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
      setBusyAction('');
    }
  }

  function navigate(nextPage) {
    setPage(nextPage);
    setMessage('');
    if (window.location.hash !== `#${nextPage}`) {
      window.location.hash = nextPage;
    }
  }

  function invalidatePlan() {
    setPlan(null);
    setOverlaps([]);
    setSaved(false);
    setPrompt2('');
  }

  function clearPlan() {
    invalidatePlan();
    setRaw2('');
  }

  function reset() {
    setResearch(null);
    setAnswers({});
    setLockedBrief(null);
    setPrompt1('');
    setRaw1('');
    setSpeaker('');
    setConsultationSource('');
    clearPlan();
  }

  function acceptResearch(result) {
    validateBrief(brief);
    validateResearch(result);
    setResearch(result);
    setAnswers({});
    setLockedBrief({ ...brief });
    setSpeaker('');
    setConsultationSource('Consulta actual');
    clearPlan();
  }

  async function importConsultationFile(file) {
    const consultation = await readConsultationPdf(file);
    setBrief(consultation.brief);
    setResearch(consultation.research);
    setAnswers(consultation.answers);
    setLockedBrief(consultation.brief);
    setSpeaker('');
    setPrompt1('');
    setRaw1('');
    setRaw2('');
    setPrompt2('');
    setOverlaps([]);
    setPlan(null);
    setSaved(false);
    setConsultationSource(file.name);
    setMessage(`Consulta de ${consultation.brief.company} importada desde el PDF`);
  }

  function buildInput() {
    if (!lockedBrief || !research || !interviewComplete) {
      throw Error('Completa todas las respuestas en Consultor antes de continuar');
    }
    return { brief: lockedBrief, research, answers };
  }

  async function acceptPlan(result) {
    validatePlan(result, lockedBrief.company);
    const review = await post('plan/review', result);
    if (!review || !Array.isArray(review.overlaps)) {
      throw Error('Respuesta de revisión no válida');
    }
    setPlan(result);
    setOverlaps(review.overlaps);
    setSaved(false);
  }

  function actionButton(label, action, { primary = false, disabled = false } = {}) {
    const isBusy = busyAction === label;
    return (
      <button
        type="button"
        className={`btn app-button ${primary ? 'btn-primary' : 'btn-outline-primary'}`}
        disabled={busy || disabled}
        aria-busy={isBusy}
        onClick={() => run(action, label)}
      >
        {isBusy && <span className="button-spinner" aria-hidden="true" />}
        {isBusy ? `${label}…` : label}
      </button>
    );
  }

  function updateBrief(field, value) {
    setBrief({ ...brief, [field]: value });
    reset();
  }

  function renderHome() {
    return (
      <section className="landing-page">
        <h1 className="landing-title"><span className="accent">¡</span>Prepara tu charla<span className="accent">!</span></h1>
        <div className="landing-cards">
          <article className="landing-card">
            <h2>¿Vas a contactar con una empresa?</h2>
            <p>
              Te ayudamos a redactar preguntas personalizadas para definir las necesidades de la empresa cliente.
            </p>
            <button type="button" className="btn btn-primary app-button landing-button" onClick={() => navigate('consultor')}>
              Consultor
            </button>
          </article>
          <article className="landing-card">
            <h2>¿Tienes una charla por dar?</h2>
            <p>
              Te ayudamos a redactar el guion personalizado a la empresa, sus trabajadores y departamentos.
              {' '}Accede a nuestra herramienta.
            </p>
            <button type="button" className="btn btn-primary app-button landing-button" onClick={() => navigate('analista')}>
              Analista
            </button>
          </article>
        </div>
      </section>
    );
  }

  function renderConsultor() {
    const consultationPayload = interviewComplete
      ? encodeConsultation({
        format: consultationFormat,
        version: 1,
        brief: lockedBrief,
        research,
        answers,
      })
      : '';

    return (
      <>
        <header className="page-header">
          <button type="button" className="text-button" onClick={() => navigate('inicio')}>
            ← Inicio
          </button>
            <span className="page-mark">CRECERES</span>
          <button type="button" className="text-button" onClick={() => navigate('analista')}>
            Analista →
          </button>
        </header>
        <h1 className="page-title"><span className="accent">¡</span>Consultor<span className="accent">!</span></h1>
        <p className="page-lead">
          Prepara la conversación y recoge las respuestas que Nexo obtiene de la empresa.
        </p>

        <section className="glass-panel">
          <h2>Empresa y contexto</h2>
          {Object.keys(brief).map((field) => (
            <label key={field} className="form-field">
              <span>{({ company: 'Empresa', sector: 'Sector', website: 'Web oficial', context: 'Contexto manual' })[field]}</span>
              <input
                className="form-control"
                value={brief[field]}
                onChange={(event) => updateBrief(field, event.target.value)}
              />
            </label>
          ))}
          <div className="action-row">
            {actionButton('Preparar prompt consultor', async () => {
              validateBrief(brief);
              setPrompt1((await post('research/prompt', brief)).prompt);
            })}
            {actionButton('Usar ejemplo simulado', async () => acceptResearch(await post('research/demo', brief)))}
          </div>
          {prompt1 && (
            <div className="prompt-box">
              <label className="form-field">
                Prompt para Copilot o Claude
                <textarea className="form-control" rows="7" readOnly value={prompt1} />
              </label>
              {actionButton('Copiar prompt', () => navigator.clipboard.writeText(prompt1))}
            </div>
          )}
          <label className="form-field">
            Pegar JSON del consultor
            <textarea className="form-control" rows="4" value={raw1} onChange={(event) => setRaw1(event.target.value)} />
          </label>
          {actionButton('Importar investigación', async () => acceptResearch(JSON.parse(raw1)))}
          <p className="privacy-note">
            No incluyas información confidencial al copiar datos a una herramienta externa.
          </p>
        </section>

        {research && (
          <section className="glass-panel">
            <div className="section-heading">
              <h2>Entrevista con Nexo</h2>
              <span className={`mode-badge ${research.mode === 'demo' ? 'mode-demo' : ''}`}>
                {research.mode === 'demo' ? 'Modo simulación' : 'Resultado externo · revisar fuentes'}
              </span>
            </div>
            <details className="research-details">
              <summary>Hechos e hipótesis</summary>
              <ul>
                {research.facts.map((fact, index) => <li key={index}>{fact.text} — {fact.source}</li>)}
                {research.hypotheses.map((hypothesis, index) => <li key={`h${index}`}>Hipótesis: {hypothesis}</li>)}
              </ul>
            </details>
            {research.questions.map((question) => (
              <label key={question.id} className="form-field">
                <span>{question.text}</span>
                <textarea
                  className="form-control"
                  rows="3"
                  value={answers[question.id] || ''}
                  onChange={(event) => {
                    setAnswers({ ...answers, [question.id]: event.target.value });
                    clearPlan();
                  }}
                />
              </label>
            ))}
            <p className="privacy-note">
              {interviewComplete
                ? 'Entrevista completa. Ya puedes pasar al análisis.'
                : 'Nexo rellena estas respuestas durante la conversación; indica “No sabemos” si hace falta.'}
            </p>
            <button type="button" className="btn btn-primary app-button" onClick={() => navigate('analista')}>
              Continuar al analista
            </button>
          </section>
        )}

        {interviewComplete && (
          <section className="glass-panel">
            <div id="consultant-printable">
              <h2>Ficha de consulta · {lockedBrief.company}</h2>
              <p><strong>Sector:</strong> {lockedBrief.sector}</p>
              {lockedBrief.website && <p><strong>Web:</strong> {lockedBrief.website}</p>}
              {lockedBrief.context && <p><strong>Contexto:</strong> {lockedBrief.context}</p>}
              <p><strong>Modo:</strong> {research.mode === 'demo' ? 'Simulación' : 'Resultado externo · revisar fuentes'}</p>
              <h3>Investigación</h3>
              <ul>
                {research.facts.map((fact, index) => <li key={index}>{fact.text} — {fact.source}</li>)}
                {research.hypotheses.map((hypothesis, index) => <li key={`h${index}`}>Hipótesis: {hypothesis}</li>)}
              </ul>
              <h3>Respuestas de la entrevista</h3>
              {research.questions.map((question) => (
                <p key={question.id}><strong>{question.text}</strong><br />{answers[question.id]}</p>
              ))}
              <div className="pdf-export-only">
                <h3>Datos para importar en Analista</h3>
                <p>No edites el bloque entre las marcas de importación.</p>
                <div className="pdf-import-data">
                  <span>{dataStartMarker}</span>
                  <span>{consultationPayload}</span>
                  <span>{dataEndMarker}</span>
                </div>
              </div>
            </div>
            <p className="privacy-note">
              El PDF incluye las respuestas y la investigación. Guárdalo de forma segura si contiene información sensible.
            </p>
            <button type="button" className="btn btn-primary app-button" onClick={() => window.print()}>
              Exportar ficha PDF / imprimir
            </button>
          </section>
        )}
      </>
    );
  }

  function renderAnalista() {
    const missingAnswers = research
      ? research.questions.filter((question) => !isText(answers[question.id])).length
      : 0;

    return (
      <>
        <header className="page-header">
          <button type="button" className="text-button" onClick={() => navigate('inicio')}>
            ← Inicio
          </button>
          <span className="page-mark">CRECERES</span>
          <button type="button" className="text-button" onClick={() => navigate('consultor')}>
            ← Consultor
          </button>
        </header>
        <h1 className="page-title"><span className="accent">¡</span>Analista<span className="accent">!</span></h1>
        <p className="page-lead">
          Convierte las respuestas en un esquema práctico y revisa posibles temas repetidos antes de guardarlo.
        </p>

        <section className="glass-panel">
          <h2>Importar consulta anterior</h2>
          <p>Selecciona un PDF exportado desde Consultor. No necesitas repetir la consulta.</p>
          <label className="form-field" htmlFor="consultation-pdf">
            Ficha de Consultor en PDF
            <input
              id="consultation-pdf"
              className="form-control"
              type="file"
              accept="application/pdf,.pdf"
              disabled={busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) run(() => importConsultationFile(file), 'Importando PDF');
              }}
            />
          </label>
          {consultationSource && (
            <p className="privacy-note">Consulta cargada desde: {consultationSource}</p>
          )}
        </section>

        {!research ? (
          <section className="glass-panel empty-state">
            <h2>Prepara un esquema personalizado</h2>
            <p>Importa una ficha PDF anterior o comienza una consulta nueva para recoger las respuestas del cliente.</p>
            <button type="button" className="btn btn-primary app-button" onClick={() => navigate('consultor')}>
              Iniciar en Consultor
            </button>
          </section>
        ) : (
          <>
            <section className="glass-panel">
              <div className="section-heading">
                <h2>Preparar esquema</h2>
                <span className="company-badge">{lockedBrief?.company}</span>
              </div>
              {missingAnswers > 0 && (
                <p className="inline-notice">
                  Faltan {missingAnswers} respuesta{missingAnswers === 1 ? '' : 's'} en Consultor para continuar.
                </p>
              )}
              <div className="action-row">
                {actionButton('Preparar prompt planificador', async () => {
                  setPrompt2((await post('plan/prompt', buildInput())).prompt);
                }, { disabled: !interviewComplete })}
                {actionButton('Generar esquema simulado', async () => {
                  await acceptPlan(await post('plan/demo', buildInput()));
                }, { primary: true, disabled: !interviewComplete })}
              </div>
              {prompt2 && (
                <div className="prompt-box">
                  <label className="form-field">
                    Prompt para Copilot o Claude
                    <textarea className="form-control" rows="7" readOnly value={prompt2} />
                  </label>
                  {actionButton('Copiar prompt', () => navigator.clipboard.writeText(prompt2))}
                </div>
              )}
              <label className="form-field">
                Pegar JSON del planificador
                <textarea
                  className="form-control"
                  rows="4"
                  value={raw2}
                  onChange={(event) => {
                    setRaw2(event.target.value);
                    invalidatePlan();
                  }}
                />
              </label>
              {actionButton('Importar esquema', async () => {
                buildInput();
                await acceptPlan(JSON.parse(raw2));
              }, { disabled: !interviewComplete })}
            </section>

            {plan && (
              <section className="glass-panel">
                <div id="printable">
                  <div className="section-heading">
                    <div>
                      <h2>Esquema · {plan.company}</h2>
                      <p className="plan-meta">
                        {plan.mode === 'demo' ? 'Simulación' : 'Resultado externo'} · {speaker || 'Ponente pendiente'}
                      </p>
                    </div>
                    {overlaps.length > 0 && <span className="overlap-badge">{overlaps.length} tema(s) por revisar</span>}
                  </div>
                  {plan.topics.map((topic) => (
                    <article key={topic.key} className="plan-topic">
                      <h3>{topic.title}</h3>
                      <p>{topic.reason}</p>
                      <p><strong>Ejemplo:</strong> {topic.example}</p>
                    </article>
                  ))}
                  <h3 className="subheading">Próximos pasos</h3>
                  <ul>{plan.nextSteps.map((step, index) => <li key={index}>{step}</li>)}</ul>
                  {overlaps.length > 0 && (
                    <div className="overlap-list">
                      <h3 className="subheading">Temas repetidos: revisar</h3>
                      {overlaps.map((overlap, index) => (
                        <p key={index}>
                          {overlap.title} — ya registrado por {overlap.previousSpeaker}: {overlap.previousTitle}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
                <label className="form-field speaker-field">
                  Ponente
                  <input
                    className="form-control"
                    value={speaker}
                    onChange={(event) => {
                      setSpeaker(event.target.value);
                      setSaved(false);
                    }}
                  />
                </label>
                <div className="action-row">
                  {actionButton(saved ? 'Guardado en historial' : 'Guardar tras revisar', async () => {
                    if (!isText(speaker)) throw Error('Introduce ponente');
                    const result = await post('history', { plan, speaker });
                    if (!result.saved) throw Error('No se pudo guardar el esquema');
                    setSaved(true);
                    setMessage('Esquema guardado en historial');
                  }, { primary: true, disabled: saved })}
                  <button type="button" className="btn btn-outline-primary app-button" onClick={() => window.print()}>
                    Guardar PDF / imprimir
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <div className="app-shell">
      <main className={`app-container ${page === 'inicio' ? 'app-container-home' : ''}`}>
        {message && <div role="alert" className="app-alert">{message}</div>}
        {page === 'inicio' && renderHome()}
        {page === 'consultor' && renderConsultor()}
        {page === 'analista' && renderAnalista()}
      </main>
    </div>
  );
}
