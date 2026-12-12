import React, { useEffect, useState } from 'react';
import { post } from './api.js';

const pages = ['inicio', 'consultor', 'analista'];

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
    clearPlan();
  }

  function acceptResearch(result) {
    validateBrief(brief);
    validateResearch(result);
    setResearch(result);
    setAnswers({});
    setLockedBrief({ ...brief });
    setSpeaker('');
    clearPlan();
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

        {!research ? (
          <section className="glass-panel empty-state">
            <h2>Primero, conoce la necesidad</h2>
            <p>Completa la investigación y la entrevista en Consultor para preparar un esquema personalizado.</p>
            <button type="button" className="btn btn-primary app-button" onClick={() => navigate('consultor')}>
              Ir a Consultor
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
