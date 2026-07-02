

import { useState, useEffect, useRef } from "react";

const T = {
  bg: "#F7F7F5", surface: "#FFFFFF", surfaceHover: "#F2F2F0",
  border: "#E4E4E0", borderStrong: "#C8C8C2",
  text: "#1A1A18", textSub: "#6B6B65", textMuted: "#9E9E98",
  accent: "#1A1A18", accentFg: "#FFFFFF",
  radius: 10, radiusSm: 6,
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${T.bg}; }
  button {
    font-family: inherit; font-size: 13px; font-weight: 500;
    border: 1px solid ${T.border}; border-radius: ${T.radiusSm}px;
    padding: 7px 14px; background: ${T.surface}; color: ${T.text};
    cursor: pointer; transition: background 0.15s, border-color 0.15s;
  }
  button:hover { background: ${T.surfaceHover}; border-color: ${T.borderStrong}; }
  button:disabled { opacity: 0.45; cursor: not-allowed; }
  button.primary { background: ${T.accent}; color: ${T.accentFg}; border-color: ${T.accent}; }
  button.primary:hover { background: #333; border-color: #333; }
  input, select {
    font-family: inherit; font-size: 13px; padding: 9px 12px;
    border: 1px solid ${T.border}; border-radius: ${T.radiusSm}px;
    background: ${T.bg}; color: ${T.text}; outline: none; transition: border-color 0.15s;
  }
  input:focus, select:focus { border-color: ${T.borderStrong}; }
  input::placeholder { color: ${T.textMuted}; }
  label { display: block; font-size: 12px; font-weight: 500; color: ${T.textSub}; letter-spacing: 0.02em; }
  label input, label select { margin-top: 5px; width: 100%; }
`;

const STAGES = [
  { id: "substructure",   name: "Sub-structure",  tag: "01", floored: false },
  { id: "superstructure", name: "Super-structure", tag: "02", floored: true  },
  { id: "envelope",       name: "Envelope",        tag: "03", floored: true  },
  { id: "mep",            name: "MEP",             tag: "04", floored: true  },
  { id: "interiors",      name: "Interiors",       tag: "05", floored: true  },
  { id: "handover",       name: "Handover",        tag: "06", floored: true  },
];

const DEFAULT_CHECKLISTS = {
  substructure:   ["Excavation depth verified against drawings","Soil bearing capacity report on site","PCC thickness and grade confirmed","Reinforcement cover blocks placed correctly","Footing reinforcement matches structural drawing","DPC (damp proof course) level checked","Anti-termite treatment applied and recorded","Backfilling material and compaction verified"],
  superstructure: ["Column centerlines verified against grid","Shuttering alignment and plumb checked","Reinforcement spacing and lap length verified","Concrete grade and slump test recorded","Curing schedule being followed","Beam-column junction detailing checked","Slab thickness and level verified","Construction joints treated as per spec"],
  envelope:       ["Brickwork/blockwork plumb and alignment checked","Mortar mix ratio verified","Lintel levels and placement confirmed","Waterproofing at parapets/terraces applied","Window/door frame fixing checked","External plaster thickness verified","Expansion joints provided as per drawing"],
  mep:            ["Electrical conduit routing matches drawing","Plumbing pipe slope and pressure test done","HVAC ducting clearance from structure checked","Fire-fighting line routing verified","Earthing pit and continuity checked","Sleeve provisions for services confirmed","Drainage gradient verified"],
  interiors:      ["False ceiling level and frame checked","Flooring material and level verified","Tile laying alignment and grouting checked","Paint shade matches approved sample","Modular fixtures alignment verified","Hardware (hinges, channels) quality checked","Skirting and trims finish checked"],
  handover:       ["Snag list closed and verified","All fixtures and fittings tested","As-built drawings collected","Warranty documents collected from vendors","Final cleaning completed","Client walkthrough conducted","Keys and access cards handed over"],
};

function scoreLabel(score) {
  if (score === null) return { label: "Unscored", short: "—", color: T.textMuted };
  if (score <= 4)     return { label: "Flag",        short: `${score}/10`, color: "#B94040" };
  if (score <= 6)     return { label: "Observation", short: `${score}/10`, color: "#9A6D1A" };
  return               { label: "Acceptable",  short: `${score}/10`, color: "#1A7A5E" };
}

function uid() { return Math.random().toString(36).slice(2, 10); }
async function sGet(k, fb) { try { const r = await window.storage.get(k); return r ? JSON.parse(r.value) : fb; } catch { return fb; } }
async function sSet(k, v) { try { await window.storage.set(k, JSON.stringify(v)); } catch (e) { console.error(e); } }

// Checklist key: stageId for non-floored, stageId__floorId for floored
function ck(stageId, floorId) { return floorId ? `${stageId}__${floorId}` : stageId; }

/* ── SCORE BAR ───────────────────────────────────── */
function ScoreBar({ score, onChange }) {
  const [hover, setHover] = useState(null);
  const active = hover !== null ? hover : score;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
      <div style={{ display: "flex", gap: 3 }}>
        {Array.from({ length: 11 }, (_, i) => (
          <div key={i} onClick={() => onChange(i === score ? null : i)}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
            style={{ width: 22, height: 28, border: `1.5px solid ${T.accent}`, background: active !== null && i <= active ? T.accent : "transparent", cursor: "pointer", borderRadius: 2, transition: "background 0.08s", flexShrink: 0 }} />
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 80 }}>
        {score !== null ? (
          <>
            <span style={{ fontSize: 16, fontWeight: 600, color: T.text, lineHeight: 1 }}>{score}<span style={{ fontSize: 11, fontWeight: 400, color: T.textMuted }}>/10</span></span>
            <span style={{ fontSize: 11, color: scoreLabel(score).color, fontWeight: 500 }}>{scoreLabel(score).label}</span>
          </>
        ) : <span style={{ fontSize: 12, color: T.textMuted }}>Not scored</span>}
      </div>
    </div>
  );
}

/* ── ROOT ────────────────────────────────────────── */
export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [projects, setProjects] = useState([]);
  const [floors, setFloors] = useState({});       // { projectId: { stageId: [{id,name}] } }
  const [checklists, setChecklists] = useState({}); // { projectId: { ck: [items] } }
  const [view, setView] = useState("dashboard");
  const [pid, setPid] = useState(null);
  const [stageId, setStageId] = useState(null);
  const [floorId, setFloorId] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => { (async () => { setProjects(await sGet("sc_projects", [])); setFloors(await sGet("sc_floors", {})); setChecklists(await sGet("sc_checklists", {})); setLoaded(true); })(); }, []);
  useEffect(() => { if (loaded) sSet("sc_projects", projects); }, [projects, loaded]);
  useEffect(() => { if (loaded) sSet("sc_floors", floors); }, [floors, loaded]);
  useEffect(() => { if (loaded) sSet("sc_checklists", checklists); }, [checklists, loaded]);

  const showToast = msg => { setToast(msg); setTimeout(() => setToast(""), 2500); };
  const getProject = id => projects.find(p => p.id === id);
  const getStage = id => STAGES.find(s => s.id === id);
  const getFloors = (projectId, sId) => (floors[projectId] && floors[projectId][sId]) || [];
  const getItems = (projectId, sId, fId) => (checklists[projectId] && checklists[projectId][ck(sId, fId)]) || [];

  function addFloor(projectId, sId, name) {
    const id = uid();
    setFloors(prev => ({ ...prev, [projectId]: { ...(prev[projectId] || {}), [sId]: [...(getFloors(projectId, sId)), { id, name }] } }));
    return id;
  }

  function deleteFloor(projectId, sId, fId) {
    setFloors(prev => ({ ...prev, [projectId]: { ...prev[projectId], [sId]: prev[projectId][sId].filter(f => f.id !== fId) } }));
    setChecklists(prev => { const c = { ...prev }; if (c[projectId]) { c[projectId] = { ...c[projectId] }; delete c[projectId][ck(sId, fId)]; } return c; });
  }

  function ensureChecklist(projectId, sId, fId) {
    const key = ck(sId, fId);
    setChecklists(prev => {
      if (prev[projectId] && prev[projectId][key]) return prev;
      const items = (DEFAULT_CHECKLISTS[sId] || []).map(text => ({ id: uid(), text, score: null, notes: "" }));
      return { ...prev, [projectId]: { ...(prev[projectId] || {}), [key]: items } };
    });
  }

  function updateItem(projectId, sId, fId, itemId, patch) {
    const key = ck(sId, fId);
    setChecklists(prev => {
      const items = (prev[projectId][key] || []).map(it => it.id === itemId ? { ...it, ...patch } : it);
      return { ...prev, [projectId]: { ...prev[projectId], [key]: items } };
    });
  }

  function addItem(projectId, sId, fId, text) {
    const key = ck(sId, fId);
    setChecklists(prev => {
      const items = [...(prev[projectId][key] || []), { id: uid(), text, score: null, notes: "" }];
      return { ...prev, [projectId]: { ...prev[projectId], [key]: items } };
    });
  }

  function deleteItem(projectId, sId, fId, itemId) {
    const key = ck(sId, fId);
    setChecklists(prev => {
      const items = (prev[projectId][key] || []).filter(it => it.id !== itemId);
      return { ...prev, [projectId]: { ...prev[projectId], [key]: items } };
    });
  }

  function createProject(data) {
    const id = uid();
    setProjects(prev => [{ id, ...data, createdAt: new Date().toISOString() }, ...prev]);
    setPid(id); setView("project");
  }

  function deleteProject(id) {
    setProjects(prev => prev.filter(p => p.id !== id));
    setChecklists(prev => { const c = { ...prev }; delete c[id]; return c; });
    setFloors(prev => { const f = { ...prev }; delete f[id]; return f; });
    if (pid === id) { setPid(null); setView("dashboard"); }
  }

  // Progress for a stage
  function stageProgress(projectId, sId) {
    const stage = getStage(sId);
    if (!stage.floored) {
      const items = getItems(projectId, sId, null);
      if (!items.length) return null;
      const scored = items.filter(i => i.score !== null).length;
      return Math.round(scored / items.length * 100);
    }
    const fls = getFloors(projectId, sId);
    if (!fls.length) return null;
    let total = 0, scored = 0;
    fls.forEach(f => { const items = getItems(projectId, sId, f.id); total += items.length; scored += items.filter(i => i.score !== null).length; });
    return total ? Math.round(scored / total * 100) : 0;
  }

  function overallProgress(projectId) {
    let total = 0, done = 0;
    STAGES.forEach(s => {
      if (!s.floored) {
        const items = getItems(projectId, s.id, null);
        total += items.length; done += items.filter(i => i.score !== null).length;
      } else {
        getFloors(projectId, s.id).forEach(f => {
          const items = getItems(projectId, s.id, f.id);
          total += items.length; done += items.filter(i => i.score !== null).length;
        });
      }
    });
    return total ? Math.round(done / total * 100) : 0;
  }

  function avgScore(projectId, sId, fId) {
    const items = getItems(projectId, sId, fId).filter(i => i.score !== null);
    if (!items.length) return null;
    return (items.reduce((s, i) => s + i.score, 0) / items.length).toFixed(1);
  }

  function allSnags(projectId) {
    const snags = [];
    STAGES.forEach(s => {
      if (!s.floored) {
        getItems(projectId, s.id, null).forEach(it => {
          if (it.score !== null && it.score <= 6) snags.push({ ...it, stage: s.name, stageId: s.id, floorId: null, floorName: null });
        });
      } else {
        getFloors(projectId, s.id).forEach(f => {
          getItems(projectId, s.id, f.id).forEach(it => {
            if (it.score !== null && it.score <= 6) snags.push({ ...it, stage: s.name, stageId: s.id, floorId: f.id, floorName: f.name });
          });
        });
      }
    });
    return snags;
  }

  async function generateAI(projectId, sId, fId) {
    const project = getProject(projectId);
    const stage = getStage(sId);
    const floor = fId ? getFloors(projectId, sId).find(f => f.id === fId) : null;
    setAiLoading(true);
    try {
      const prompt = `You are an expert architectural site supervisor in India. Generate a site inspection checklist for the "${stage.name}" stage${floor ? ` at ${floor.name}` : ""} of a ${project.type} project named "${project.name}" in ${project.location || "India"}. Reference NBC 2016 and Indian construction standards. Return ONLY a JSON array of strings, each a concise checklist item (max 12 words), 8-12 items, no preamble, no markdown, no backticks.`;
      const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1000, messages: [{ role: "user", content: prompt }] }) });
      const data = await res.json();
      const text = data.content.find(b => b.type === "text")?.text || "[]";
      const items = JSON.parse(text.replace(/```json|```/g, "").trim()).map(t => ({ id: uid(), text: t, score: null, notes: "" }));
      const key = ck(sId, fId);
      setChecklists(prev => ({ ...prev, [projectId]: { ...(prev[projectId] || {}), [key]: items } }));
      showToast("AI checklist generated");
    } catch (e) { console.error(e); showToast("AI generation failed"); }
    finally { setAiLoading(false); }
  }

  if (!loaded) return <div style={{ padding: "2rem", fontFamily: "Inter,sans-serif", color: T.textMuted, fontSize: 13 }}>Loading…</div>;
  const project = pid ? getProject(pid) : null;
  const stage = stageId ? getStage(stageId) : null;

  return (
    <div style={{ fontFamily: "'Inter',sans-serif", background: T.bg, minHeight: "100vh", color: T.text }}>
      <style>{css}</style>
      <header style={{ background: T.surface, borderBottom: `1px solid ${T.border}`, padding: "0 24px", height: 52, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 20 }}>
        <div onClick={() => setView("dashboard")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="1" y="1" width="7" height="7" rx="2" fill={T.accent} /><rect x="10" y="1" width="7" height="7" rx="2" fill={T.accent} opacity=".3" /><rect x="1" y="10" width="7" height="7" rx="2" fill={T.accent} opacity=".3" /><rect x="10" y="10" width="7" height="7" rx="2" fill={T.accent} opacity=".6" /></svg>
          <span style={{ fontWeight: 600, fontSize: 14, letterSpacing: "-0.01em" }}>SiteCheck</span>
        </div>
        {project && <span style={{ fontSize: 12, color: T.textSub, fontWeight: 500 }}>{project.name}</span>}
      </header>

      {toast && <div style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", background: T.accent, color: T.accentFg, borderRadius: 20, padding: "8px 18px", fontSize: 12, fontWeight: 500, zIndex: 99 }}>{toast}</div>}

      <main style={{ maxWidth: 680, margin: "0 auto", padding: "28px 20px 60px" }}>

        {view === "dashboard" && <Dashboard projects={projects} overallProgress={overallProgress} onOpen={id => { setPid(id); setView("project"); }} onNew={() => setView("newProject")} onDelete={deleteProject} />}

        {view === "newProject" && <NewProjectForm onCreate={createProject} onCancel={() => setView("dashboard")} />}

        {view === "project" && pid && (
          <ProjectView project={project} stages={STAGES} stageProgress={s => stageProgress(pid, s)} snagCount={allSnags(pid).length}
            onOpenStage={sId => {
              setStageId(sId);
              const s = getStage(sId);
              if (!s.floored) { ensureChecklist(pid, sId, null); setFloorId(null); setView("checklist"); }
              else setView("floorList");
            }}
            onOpenSnags={() => setView("snags")} onOpenReport={() => setView("report")} />
        )}

        {view === "floorList" && pid && stageId && (
          <FloorListView project={project} stage={stage}
            floors={getFloors(pid, stageId)}
            getFloorProgress={fId => {
              const items = getItems(pid, stageId, fId);
              if (!items.length) return null;
              return Math.round(items.filter(i => i.score !== null).length / items.length * 100);
            }}
            getFloorAvg={fId => avgScore(pid, stageId, fId)}
            onAddFloor={name => { const fId = addFloor(pid, stageId, name); ensureChecklist(pid, stageId, fId); setFloorId(fId); setView("checklist"); }}
            onOpenFloor={fId => { ensureChecklist(pid, stageId, fId); setFloorId(fId); setView("checklist"); }}
            onDeleteFloor={fId => deleteFloor(pid, stageId, fId)}
            onBack={() => setView("project")} />
        )}

        {view === "checklist" && pid && stageId && (
          <ChecklistView project={project} stage={stage}
            floorName={floorId ? getFloors(pid, stageId).find(f => f.id === floorId)?.name : null}
            items={getItems(pid, stageId, floorId)}
            onUpdate={(iid, patch) => updateItem(pid, stageId, floorId, iid, patch)}
            onAdd={text => addItem(pid, stageId, floorId, text)}
            onDelete={iid => deleteItem(pid, stageId, floorId, iid)}
            onBack={() => { if (stage.floored) setView("floorList"); else setView("project"); }}
            onGenerateAI={() => generateAI(pid, stageId, floorId)}
            aiLoading={aiLoading} />
        )}

        {view === "snags" && pid && <SnagsView project={project} snags={allSnags(pid)} onBack={() => setView("project")} />}

        {view === "report" && pid && (
          <ReportView project={project} stages={STAGES}
            getFloors={sId => getFloors(pid, sId)}
            getItems={(sId, fId) => getItems(pid, sId, fId)}
            avgScore={(sId, fId) => avgScore(pid, sId, fId)}
            onBack={() => setView("project")} />
        )}
      </main>
    </div>
  );
}

/* ── DASHBOARD ───────────────────────────────────── */
function Dashboard({ projects, overallProgress, onOpen, onNew, onDelete }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 24 }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 500, color: T.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>Projects</p>
          <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>Your workspace</h1>
        </div>
        <button className="primary" onClick={onNew}>+ New project</button>
      </div>
      {projects.length === 0 ? (
        <div style={{ border: `1px dashed ${T.border}`, borderRadius: T.radius, padding: "48px 24px", textAlign: "center" }}>
          <p style={{ fontSize: 13, color: T.textSub, marginBottom: 14 }}>No projects yet. Create your first one.</p>
          <button onClick={onNew}>Create project</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {projects.map(p => {
            const prog = overallProgress(p.id);
            return (
              <div key={p.id} onClick={() => onOpen(p.id)} style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: "16px 18px", cursor: "pointer" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = T.borderStrong}
                onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <p style={{ fontWeight: 500, fontSize: 14, marginBottom: 2 }}>{p.name}</p>
                    <p style={{ fontSize: 12, color: T.textSub }}>{p.type}{p.location ? ` · ${p.location}` : ""}{p.client ? ` · ${p.client}` : ""}</p>
                  </div>
                  <button onClick={e => { e.stopPropagation(); onDelete(p.id); }} style={{ border: "none", background: "none", padding: "2px 6px", color: T.textMuted }}>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 4h10M5 4V2.5a.5.5 0 01.5-.5h3a.5.5 0 01.5.5V4m1.5 0-.6 7.5H4.1L3.5 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                </div>
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: T.textMuted, marginBottom: 5 }}>
                    <span style={{ letterSpacing: "0.03em" }}>ITEMS SCORED</span>
                    <span style={{ fontWeight: 500 }}>{prog}%</span>
                  </div>
                  <div style={{ height: 3, background: T.border, borderRadius: 2, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${prog}%`, background: T.accent, borderRadius: 2, transition: "width 0.4s ease" }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── NEW PROJECT ─────────────────────────────────── */
function NewProjectForm({ onCreate, onCancel }) {
  const [name, setName] = useState(""); const [type, setType] = useState("Residential");
  const [location, setLocation] = useState(""); const [client, setClient] = useState("");
  return (
    <div>
      <BackBtn onClick={onCancel} />
      <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 24 }}>New project</h1>
      <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: "20px", display: "flex", flexDirection: "column", gap: 14 }}>
        <label>Project name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Shahjahanpur Township" /></label>
        <label>Project type<select value={type} onChange={e => setType(e.target.value)}><option>Residential</option><option>Commercial</option><option>Institutional</option><option>Public / Civic</option><option>Interior fit-out</option><option>Mixed-use / Township</option></select></label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <label>Location<input value={location} onChange={e => setLocation(e.target.value)} placeholder="City, State" /></label>
          <label>Client name<input value={client} onChange={e => setClient(e.target.value)} placeholder="Optional" /></label>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
          <button onClick={onCancel}>Cancel</button>
          <button className="primary" disabled={!name.trim()} onClick={() => name.trim() && onCreate({ name: name.trim(), type, location: location.trim(), client: client.trim() })}>Create project</button>
        </div>
      </div>
    </div>
  );
}

/* ── PROJECT VIEW ────────────────────────────────── */
function ProjectView({ project, stages, stageProgress, snagCount, onOpenStage, onOpenSnags, onOpenReport }) {
  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <p style={{ fontSize: 11, fontWeight: 500, color: T.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>{project.type}</p>
        <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 4 }}>{project.name}</h1>
        {(project.location || project.client) && <p style={{ fontSize: 13, color: T.textSub }}>{[project.location, project.client].filter(Boolean).join(" · ")}</p>}
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 28 }}>
        <button onClick={onOpenSnags} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M6.5 1v5M6.5 9v2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /><circle cx="6.5" cy="6.5" r="5.5" stroke="currentColor" strokeWidth="1.2" /></svg>
          Snag register{snagCount > 0 ? ` (${snagCount})` : ""}
        </button>
        <button onClick={onOpenReport} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 11.5h9M4 9.5V6m2.5 3.5V4M9 9.5V7.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
          Inspection report
        </button>
      </div>
      <p style={{ fontSize: 11, fontWeight: 500, color: T.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 10 }}>Site stages</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {stages.map(s => {
          const prog = stageProgress(s.id);
          return (
            <div key={s.id} onClick={() => onOpenStage(s.id)}
              style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 14 }}
              onMouseEnter={e => e.currentTarget.style.borderColor = T.borderStrong}
              onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
              <span style={{ fontSize: 11, fontWeight: 600, color: T.textMuted, minWidth: 18 }}>{s.tag}</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: prog !== null ? 5 : 0 }}>
                  <p style={{ fontWeight: 500, fontSize: 14 }}>{s.name}</p>
                  {s.floored && <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.05em", color: T.textMuted, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 4, padding: "1px 6px" }}>FLOOR-WISE</span>}
                </div>
                {prog !== null ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ flex: 1, height: 3, background: T.border, borderRadius: 2, maxWidth: 120, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${prog}%`, background: T.accent, borderRadius: 2 }} />
                    </div>
                    <span style={{ fontSize: 11, color: T.textMuted }}>{prog}% scored</span>
                  </div>
                ) : <span style={{ fontSize: 12, color: T.textMuted }}>{s.floored ? "No floors added" : "Not started"}</span>}
              </div>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4 2l4 4-4 4" stroke={T.textMuted} strokeWidth="1.3" strokeLinecap="round" /></svg>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── FLOOR LIST ──────────────────────────────────── */
function FloorListView({ project, stage, floors, getFloorProgress, getFloorAvg, onAddFloor, onOpenFloor, onDeleteFloor, onBack }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  const PRESETS = ["Basement", "Ground Floor", "First Floor", "Second Floor", "Third Floor", "Terrace"];

  function handleAdd(n) {
    if (!n.trim()) return;
    onAddFloor(n.trim());
    setName(""); setAdding(false);
  }

  return (
    <div>
      <BackBtn onClick={onBack} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 500, color: T.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>{stage.tag} / {project.name}</p>
          <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em" }}>{stage.name}</h1>
        </div>
        {!adding && <button className="primary" onClick={() => setAdding(true)}>+ Add floor</button>}
      </div>

      {adding && (
        <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: "16px", marginBottom: 16 }}>
          <p style={{ fontSize: 12, fontWeight: 500, color: T.textSub, marginBottom: 10 }}>Quick select</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
            {PRESETS.filter(p => !floors.find(f => f.name === p)).map(p => (
              <button key={p} onClick={() => handleAdd(p)} style={{ fontSize: 12, padding: "5px 12px" }}>{p}</button>
            ))}
          </div>
          <p style={{ fontSize: 12, fontWeight: 500, color: T.textSub, marginBottom: 6 }}>Or name it</p>
          <div style={{ display: "flex", gap: 8 }}>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Mezzanine, Podium level…" style={{ flex: 1 }}
              onKeyDown={e => { if (e.key === "Enter") handleAdd(name); }} />
            <button className="primary" onClick={() => handleAdd(name)} disabled={!name.trim()}>Add</button>
            <button onClick={() => { setAdding(false); setName(""); }}>Cancel</button>
          </div>
        </div>
      )}

      {floors.length === 0 ? (
        <div style={{ border: `1px dashed ${T.border}`, borderRadius: T.radius, padding: "40px 24px", textAlign: "center" }}>
          <p style={{ fontSize: 13, color: T.textSub, marginBottom: 14 }}>No floors added yet. Add floors to begin inspection.</p>
          <button onClick={() => setAdding(true)}>+ Add floor</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {floors.map((f, idx) => {
            const prog = getFloorProgress(f.id);
            const avg = getFloorAvg(f.id);
            return (
              <div key={f.id} onClick={() => onOpenFloor(f.id)}
                style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 14 }}
                onMouseEnter={e => e.currentTarget.style.borderColor = T.borderStrong}
                onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
                <div style={{ width: 28, height: 28, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: T.textSub }}>{String(idx + 1).padStart(2, "0")}</span>
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 500, fontSize: 14, marginBottom: prog !== null ? 5 : 0 }}>{f.name}</p>
                  {prog !== null ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ flex: 1, height: 3, background: T.border, borderRadius: 2, maxWidth: 100, overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${prog}%`, background: T.accent, borderRadius: 2 }} />
                      </div>
                      <span style={{ fontSize: 11, color: T.textMuted }}>{prog}% scored</span>
                      {avg && <span style={{ fontSize: 11, fontWeight: 600, color: T.text }}>avg {avg}/10</span>}
                    </div>
                  ) : <span style={{ fontSize: 12, color: T.textMuted }}>Not started</span>}
                </div>
                <button onClick={e => { e.stopPropagation(); onDeleteFloor(f.id); }} style={{ border: "none", background: "none", padding: "4px", color: T.textMuted }}>
                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 4h9M4.5 4V2.5a.5.5 0 01.5-.5h3a.5.5 0 01.5.5V4m1 0-.5 7H4l-.5-7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4 2l4 4-4 4" stroke={T.textMuted} strokeWidth="1.3" strokeLinecap="round" /></svg>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── CHECKLIST ───────────────────────────────────── */
function ChecklistView({ project, stage, floorName, items, onUpdate, onAdd, onDelete, onBack, onGenerateAI, aiLoading }) {
  const [newText, setNewText] = useState("");
  const scored = items.filter(i => i.score !== null).length;
  return (
    <div>
      <BackBtn onClick={onBack} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 500, color: T.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>
            {stage.tag} · {project.name}{floorName ? ` · ${floorName}` : ""}
          </p>
          <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em" }}>{stage.name}{floorName ? <span style={{ fontWeight: 400, color: T.textSub }}> / {floorName}</span> : ""}</h1>
        </div>
        <button onClick={onGenerateAI} disabled={aiLoading} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12 }}>
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M6.5 1L8 5h4L9 7.5l1 4-3.5-2L3 11.5l1-4L1 5h4z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /></svg>
          {aiLoading ? "Generating…" : "AI checklist"}
        </button>
      </div>

      <div style={{ display: "flex", gap: 16, marginBottom: 20, padding: "10px 14px", background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radiusSm }}>
        <span style={{ fontSize: 11, color: "#B94040", fontWeight: 500 }}>0–4 · Flag</span>
        <span style={{ fontSize: 11, color: "#9A6D1A", fontWeight: 500 }}>5–6 · Observation</span>
        <span style={{ fontSize: 11, color: "#1A7A5E", fontWeight: 500 }}>7–10 · Acceptable</span>
        <span style={{ fontSize: 11, color: T.textMuted, marginLeft: "auto" }}>{scored}/{items.length} scored</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map(item => (
          <div key={item.id} style={{ background: T.surface, border: `1px solid ${item.score !== null && item.score <= 4 ? "#F0C0C0" : item.score !== null && item.score <= 6 ? "#F0E0B0" : T.border}`, borderRadius: T.radius, padding: "14px 16px" }}>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <p style={{ flex: 1, fontSize: 13.5, lineHeight: 1.5, color: T.text }}>{item.text}</p>
              <button onClick={() => onDelete(item.id)} style={{ border: "none", background: "none", padding: "2px", color: T.textMuted }}>
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 2l9 9M11 2L2 11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
              </button>
            </div>
            <ScoreBar score={item.score} onChange={val => onUpdate(item.id, { score: val })} />
            {item.score !== null && item.score <= 6 && (
              <input value={item.notes} onChange={e => onUpdate(item.id, { notes: e.target.value })} placeholder="Describe the issue…" style={{ width: "100%", marginTop: 10, fontSize: 12 }} />
            )}
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input value={newText} onChange={e => setNewText(e.target.value)} placeholder="Add a custom item" style={{ flex: 1 }}
          onKeyDown={e => { if (e.key === "Enter" && newText.trim()) { onAdd(newText.trim()); setNewText(""); } }} />
        <button className="primary" onClick={() => { if (newText.trim()) { onAdd(newText.trim()); setNewText(""); } }}>Add</button>
      </div>
    </div>
  );
}

/* ── SNAGS ───────────────────────────────────────── */
function SnagsView({ project, snags, onBack }) {
  return (
    <div>
      <BackBtn onClick={onBack} />
      <p style={{ fontSize: 11, fontWeight: 500, color: T.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>{project.name}</p>
      <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 6 }}>Snag register</h1>
      <p style={{ fontSize: 12, color: T.textMuted, marginBottom: 20 }}>Items scored 6 or below</p>
      {snags.length === 0 ? (
        <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: "32px 20px", textAlign: "center" }}>
          <p style={{ fontSize: 13, color: T.textSub }}>No flagged items — all scores above 6.</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {snags.map(s => {
            const sl = scoreLabel(s.score);
            return (
              <div key={s.id + s.stageId} style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: "13px 15px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13.5, fontWeight: 500, marginBottom: 3 }}>{s.text}</p>
                  <p style={{ fontSize: 12, color: T.textSub }}>{s.stage}{s.floorName ? ` · ${s.floorName}` : ""}{s.notes ? ` · ${s.notes}` : ""}</p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: sl.color }}>{s.score}/10</span>
                  <span style={{ fontSize: 11, fontWeight: 500, padding: "3px 9px", borderRadius: 20, background: s.score <= 4 ? "#FCEAEA" : "#FEF6E4", color: sl.color }}>{sl.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── REPORT ──────────────────────────────────────── */
function ReportView({ project, stages, getFloors, getItems, avgScore, onBack }) {
  function handlePrint() {
    const w = window.open("", "_blank");
    let body = `<h1>${project.name}</h1><div class="meta">${project.type}${project.location ? " · " + project.location : ""}${project.client ? " · " + project.client : ""}<br>Report: ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}</div>`;
    stages.forEach(s => {
      if (!s.floored) {
        const items = getItems(s.id, null);
        if (!items.length) return;
        const avg = avgScore(s.id, null);
        body += `<h2>${s.name}${avg ? " — avg " + avg + "/10" : ""}</h2>`;
        body += items.map(it => { const sl = scoreLabel(it.score); return `<div class="item"><span>${it.text}${it.notes ? " — " + it.notes : ""}</span><span class="score" style="color:${sl.color}">${it.score !== null ? it.score + "/10" : "—"}</span></div>`; }).join("");
      } else {
        const fls = getFloors(s.id);
        if (!fls.length) return;
        body += `<h2>${s.name}</h2>`;
        fls.forEach(f => {
          const items = getItems(s.id, f.id);
          const avg = avgScore(s.id, f.id);
          body += `<h3>${f.name}${avg ? " — avg " + avg + "/10" : ""}</h3>`;
          body += items.map(it => { const sl = scoreLabel(it.score); return `<div class="item"><span>${it.text}${it.notes ? " — " + it.notes : ""}</span><span class="score" style="color:${sl.color}">${it.score !== null ? it.score + "/10" : "—"}</span></div>`; }).join("");
        });
      }
    });
    w.document.write(`<html><head><title>${project.name} — Report</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#111;max-width:700px;margin:0 auto}h1{font-size:20px;margin-bottom:2px}h2{font-size:12px;font-weight:700;margin:22px 0 4px;padding-bottom:4px;border-bottom:1px solid #ddd;text-transform:uppercase;letter-spacing:.06em;color:#555}h3{font-size:12px;font-weight:600;margin:12px 0 3px;color:#888;padding-left:8px;border-left:2px solid #ddd}.meta{font-size:12px;color:#888;margin-bottom:24px}.item{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #f0f0f0;font-size:13px}.score{font-weight:700}</style></head><body>${body}</body></html>`);
    w.document.close(); w.print();
  }

  return (
    <div>
      <BackBtn onClick={onBack} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 500, color: T.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>{project.name}</p>
          <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em" }}>Inspection report</h1>
        </div>
        <button onClick={handlePrint} className="primary" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><rect x="2" y="5" width="9" height="6" rx="1" stroke="currentColor" strokeWidth="1.2" /><path d="M4 5V3a1 1 0 011-1h3a1 1 0 011 1v2M4 9h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
          Print / Save PDF
        </button>
      </div>

      <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, overflow: "hidden" }}>
        {stages.map((s, si) => {
          if (!s.floored) {
            const items = getItems(s.id, null);
            const avg = avgScore(s.id, null);
            if (!items.length) return null;
            return (
              <div key={s.id}>
                <StageHeader tag={s.tag} name={s.name} avg={avg} first={si === 0} />
                {items.map(it => <ReportRow key={it.id} item={it} />)}
              </div>
            );
          }
          const fls = getFloors(s.id);
          if (!fls.length) return null;
          return (
            <div key={s.id}>
              <StageHeader tag={s.tag} name={s.name} avg={null} first={si === 0} />
              {fls.map(f => {
                const items = getItems(s.id, f.id);
                const avg = avgScore(s.id, f.id);
                return (
                  <div key={f.id}>
                    <div style={{ padding: "8px 16px 8px 28px", background: "#FAFAF8", borderTop: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 11, fontWeight: 500, color: T.textSub, letterSpacing: "0.03em" }}>{f.name}</span>
                      {avg && <span style={{ fontSize: 11, fontWeight: 600, color: T.text }}>avg {avg}/10</span>}
                    </div>
                    {items.map(it => <ReportRow key={it.id} item={it} indent />)}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StageHeader({ tag, name, avg, first }) {
  return (
    <div style={{ padding: "10px 16px", background: T.bg, borderTop: first ? undefined : `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: T.textSub }}>{tag} · {name}</span>
      {avg && <span style={{ fontSize: 12, fontWeight: 600, color: T.text }}>avg {avg}/10</span>}
    </div>
  );
}

function ReportRow({ item, indent }) {
  const sl = scoreLabel(item.score);
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `10px 16px 10px ${indent ? 28 : 16}px`, borderTop: `1px solid ${T.border}` }}>
      <span style={{ fontSize: 13, color: T.text, flex: 1 }}>{item.text}{item.notes ? <span style={{ color: T.textMuted }}> — {item.notes}</span> : null}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: sl.color, flexShrink: 0, marginLeft: 12 }}>{item.score !== null ? `${item.score}/10` : "—"}</span>
    </div>
  );
}

function BackBtn({ onClick }) {
  return (
    <button onClick={onClick} style={{ border: "none", background: "none", padding: 0, color: T.textSub, display: "flex", alignItems: "center", gap: 6, marginBottom: 20, fontSize: 12 }}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9 2L4 7l5 5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>Back
    </button>
  );
}
