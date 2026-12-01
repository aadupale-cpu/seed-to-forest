import { useEffect, useRef, useState } from 'react';
import {
  scrollStore,
  scrollToProgress,
  subscribeScroll,
} from '../scroll/useScrollProgress.js';
import { clamp, smootherstep, stageOpacity } from '../scene/growth.js';

const STAGE_LABELS = [
  '01 Soil',
  '02 Seed',
  '03 Seedling',
  '04 Plant',
  '05 More Plants',
  '06 Forest',
];

const CONTACT = {
  name: 'Alpha Joseph Dupale',
  role: 'Agricultural Systems · AI Workflows & Farm Data Systems',
  location: 'District 2, Ho Chi Minh City (Saigon), Vietnam',
  email: 'aadupale@up.edu.ph',
  mailto:
    'mailto:aadupale@up.edu.ph?subject=Opportunity%20for%20Alpha%20Joseph%20Dupale',
  github: 'https://github.com/aadupale-cpu',
  linkedin: 'https://linkedin.com/in/ajd000',
  portfolio: 'https://aadupale-cpu.github.io/ajad.portfolie.26/',
};

const SHOWCASE_PROJECTS = [
  {
    title: 'FarmBook',
    tag: 'Farm Data Systems',
    summary:
      'Field-ready farm management and operations tracking app built for agricultural teams.',
    href: 'https://aadupale-cpu.github.io/farmbook/',
    cta: 'Open live app ↗',
  },
  {
    title: 'HerdBook',
    tag: 'Livestock Records',
    summary:
      'Structured herd record-keeping and workflow tooling designed for day-to-day farm operations.',
    href: 'https://github.com/aadupale-cpu/herdbook',
    cta: 'View on GitHub ↗',
  },
  {
    title: 'Full Portfolio',
    tag: 'AI Workflows & STEM',
    summary:
      'Complete archive of Python, Zalo/Zapier, AI workflow automation, and STEM teaching work.',
    href: 'https://aadupale-cpu.github.io/ajad.portfolie.26/',
    cta: 'Visit portfolio ↗',
  },
];

export function Overlay({ stages }) {
  const progressBarRef = useRef(null);
  const progressReadoutRef = useRef(null);
  const scrollHintRef = useRef(null);
  const ctaRef = useRef(null);
  const stageRefs = useRef([]);
  const navBtnRefs = useRef([]);
  const scrimRef = useRef(null);
  const [drawerSection, setDrawerSection] = useState(null);

  useEffect(() => {
    const updateDom = (store) => {
      const p = clamp(store.current, 0, 1);

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${Math.max(0.005, p)})`;
      }
      if (progressReadoutRef.current) {
        progressReadoutRef.current.textContent = `${Math.round(p * 100)}%`;
      }
      if (scrollHintRef.current) {
        const hintOpacity = 1 - smootherstep(0.015, 0.08, p);
        scrollHintRef.current.style.opacity = String(hintOpacity);
        scrollHintRef.current.style.pointerEvents =
          hintOpacity > 0.05 ? 'auto' : 'none';
      }

      // Subtle dark scrim adapts slightly when the background brightens (dawn -> forest)
      if (scrimRef.current) {
        const brightWorld = smootherstep(0.35, 0.55, p);
        scrimRef.current.style.opacity = String(0.32 + 0.24 * brightWorld);
      }

      let activeIdx = 0;
      for (let i = 0; i < stages.length; i++) {
        const st = stages[i];
        if (p >= st.from && (p < st.to || i === stages.length - 1)) {
          activeIdx = i;
        }
        const el = stageRefs.current[i];
        if (el) {
          const op = stageOpacity(
            p,
            st.from,
            st.to,
            i === 0,
            i === stages.length - 1
          );
          const yShift = store.reducedMotion ? 0 : (1 - op) * 14;
          el.style.opacity = String(op);
          el.style.transform = `translate3d(0, ${yShift.toFixed(2)}px, 0)`;
          el.style.pointerEvents = op > 0.5 ? 'auto' : 'none';
        }
      }

      for (let i = 0; i < navBtnRefs.current.length; i++) {
        const btn = navBtnRefs.current[i];
        if (!btn) continue;
        const isActive = i === activeIdx;
        btn.dataset.active = isActive ? 'true' : 'false';
        btn.setAttribute('aria-current', isActive ? 'step' : 'false');
      }

      if (ctaRef.current) {
        const ctaOp = smootherstep(0.91, 0.96, p);
        ctaRef.current.style.opacity = String(ctaOp);
        ctaRef.current.style.transform = `translate3d(0, ${
          store.reducedMotion ? 0 : ((1 - ctaOp) * 12).toFixed(2)
        }px, 0)`;
        ctaRef.current.style.pointerEvents = ctaOp > 0.35 ? 'auto' : 'none';
      }
    };

    updateDom(scrollStore);
    return subscribeScroll(updateDom);
  }, [stages]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && drawerSection) {
        setDrawerSection(null);
      }
    };
    const onHash = () => {
      if (window.location.hash === '#projects') setDrawerSection('projects');
      if (window.location.hash === '#contact') setDrawerSection('contact');
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHash);
    };
  }, [drawerSection]);

  const openSection = (section) => (e) => {
    e.preventDefault();
    setDrawerSection(section);
    window.history.replaceState(null, '', `#${section}`);
  };

  return (
    <div className="overlay-root">
      <a
        href="#projects"
        className="skip-link"
        onClick={openSection('projects')}
      >
        Skip 3D journey to projects
      </a>

      {/* Soft adaptive legibility scrim */}
      <div ref={scrimRef} className="legibility-scrim" aria-hidden="true" />

      {/* Fixed minimal top nav */}
      <header className="top-nav">
        <a
          href="#top"
          className="brand-mark"
          onClick={(e) => {
            e.preventDefault();
            setDrawerSection(null);
            scrollToProgress(0);
          }}
        >
          Alpha Joseph Dupale
        </a>
        <nav aria-label="Primary navigation" className="nav-links">
          <a href="#projects" onClick={openSection('projects')}>
            Work
          </a>
          <a href="#contact" onClick={openSection('contact')}>
            Contact
          </a>
        </nav>
      </header>

      {/* Left-edge thin progress rail & clickable stage labels */}
      <aside className="stage-rail" aria-label="Journey stages">
        <div className="progress-track" aria-hidden="true">
          <div ref={progressBarRef} className="progress-fill" />
        </div>
        <ol className="stage-list">
          {stages.map((st, idx) => {
            const label = STAGE_LABELS[idx] || `0${idx + 1} ${st.id}`;
            const targetP = idx === 0 ? 0 : idx === stages.length - 1 ? 0.96 : (st.from + st.to) * 0.5;
            return (
              <li key={st.id}>
                <button
                  ref={(el) => {
                    navBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  className="stage-btn"
                  data-active={idx === 0 ? 'true' : 'false'}
                  onClick={() => scrollToProgress(targetP)}
                >
                  <span className="stage-dot" aria-hidden="true" />
                  <span className="stage-label">{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div
          ref={progressReadoutRef}
          className="progress-readout"
          aria-hidden="true"
        >
          0%
        </div>
      </aside>

      {/* Centered stage headlines */}
      <main id="journey-copy" className="stage-headlines">
        <p className="sr-only">
          Interactive 3D scroll journey moving through six stages: Soil, Seed,
          Seedling, Plant, More Plants, and Forest.
        </p>

        {stages.map((st, idx) => (
          <section
            key={st.id}
            ref={(el) => {
              stageRefs.current[idx] = el;
            }}
            className="headline-block"
            style={{ opacity: idx === 0 ? 1 : 0 }}
          >
            <p className="headline-kicker">
              {STAGE_LABELS[idx] || `0${idx + 1}`}
            </p>
            <h1 className="headline-title">{st.title}</h1>
          </section>
        ))}

        {/* Final stage CTA */}
        <div
          ref={ctaRef}
          className="final-cta-wrap"
          style={{ opacity: 0, pointerEvents: 'none' }}
        >
          <a
            href="#projects"
            className="cta-button"
            onClick={openSection('projects')}
          >
            View projects
          </a>
        </div>
      </main>

      {/* Initial scroll cue */}
      <div ref={scrollHintRef} className="scroll-hint" aria-hidden="true">
        <span>Scroll to grow</span>
        <span className="scroll-arrow">↓</span>
      </div>

      {/* Accessible Projects / Contact Sheet */}
      {drawerSection && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerSection(null);
          }}
        >
          <div className="sheet-panel" id={drawerSection}>
            <div className="sheet-header">
              <h2 id="sheet-heading">
                {drawerSection === 'projects' ? 'Selected Work' : 'Contact'}
              </h2>
              <button
                type="button"
                className="sheet-close"
                onClick={() => setDrawerSection(null)}
                aria-label="Close panel"
              >
                Close ✕
              </button>
            </div>

            {drawerSection === 'projects' ? (
              <div className="project-grid">
                {SHOWCASE_PROJECTS.map((proj) => (
                  <article key={proj.title} className="project-card">
                    <span className="project-tag">{proj.tag}</span>
                    <h3>{proj.title}</h3>
                    <p>{proj.summary}</p>
                    <a
                      className="project-link"
                      href={proj.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {proj.cta}
                    </a>
                  </article>
                ))}
              </div>
            ) : (
              <div className="contact-body">
                <div>
                  <p className="contact-name">{CONTACT.name}</p>
                  <p className="contact-meta">{CONTACT.role}</p>
                  <p className="contact-meta">{CONTACT.location}</p>
                </div>
                <p>
                  Available for AI workflow automation, farm data systems, data
                  cleaning, and in-person STEM/English demo lessons in Ho Chi
                  Minh City or remotely.
                </p>
                <div className="contact-actions">
                  <a className="cta-button" href={CONTACT.mailto}>
                    {CONTACT.email}
                  </a>
                  <a
                    className="cta-button cta-secondary"
                    href={CONTACT.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    LinkedIn ↗
                  </a>
                  <a
                    className="cta-button cta-secondary"
                    href={CONTACT.github}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GitHub ↗
                  </a>
                  <a
                    className="cta-button cta-secondary"
                    href={CONTACT.portfolio}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Portfolio ↗
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
