import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useToast } from '../app.jsx';
import { getProjects, createProject, deleteProject, updateProject, logout as apiLogout } from '../api.js';
import useReveal from '../hooks/useReveal.js';
import useEscape from '../hooks/useEscape.js';
import useTitle from '../hooks/useTitle.js';
import FlightPath from '../components/FlightPath.jsx';
import { IconPin, IconCalendar, IconEdit, IconTrash, IconPlus, IconLogout, IconCompass } from '../components/icons.jsx';

function ProjectModal({ project, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: project?.name || '',
    description: project?.description || '',
    cover_url: project?.cover_url || '',
    start_date: project?.start_date || '',
  });
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(project?.cover_url || '');
  const toast = useToast();
  const isEdit = !!project;
  useEscape(onClose);

  function handleUrlChange(e) {
    const val = e.target.value;
    setForm((f) => ({ ...f, cover_url: val }));
    setPreview(val);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || null,
        cover_url: form.cover_url || null,
        start_date: form.start_date || null,
      };
      if (isEdit) {
        await updateProject(project.id, payload);
        toast('Project updated', 'success');
      } else {
        await createProject(payload);
        toast('Project created', 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">{isEdit ? 'Edit project' : 'New project'}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Project name</label>
              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Summer in Japan"
                required
                autoFocus
              />
            </div>
            <div className="field">
              <label>Description (optional)</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="What's this trip about?"
                rows={3}
                style={{ resize: 'vertical' }}
              />
            </div>
            <div className="field">
              <label>Start date (optional)</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
              />
            </div>
            <div className="field">
              <label>Cover image URL (optional)</label>
              <input value={form.cover_url} onChange={handleUrlChange} placeholder="https://example.com/photo.jpg" />
            </div>

            {preview && (
              <div style={{ marginBottom: 16 }}>
                <img
                  src={preview}
                  alt="Cover preview"
                  style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                  onLoad={(e) => { e.target.style.display = 'block'; }}
                />
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" style={{ width: 'auto' }} disabled={loading}>
                {loading ? 'Saving…' : isEdit ? 'Save changes' : 'Create project'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [query, setQuery] = useState('');
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const revealRef = useReveal([projects.length, loading, query]);
  useTitle('My projects');

  const q = query.trim().toLowerCase();
  const shown = q
    ? projects.filter((p) => `${p.name} ${p.description || ''}`.toLowerCase().includes(q))
    : projects;

  async function load() {
    try {
      const data = await getProjects();
      setProjects(data);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleDelete(e, id) {
    e.stopPropagation();
    if (!confirm('Delete this project and all its places?')) return;
    try {
      await deleteProject(id);
      setProjects((ps) => ps.filter((p) => p.id !== id));
      toast('Project deleted', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function handleLogout() {
    try { await apiLogout(); } catch {}
    logout();
  }

  return (
    <div className="app-layout" ref={revealRef}>
      <header className="topbar">
        <div className="topbar-logo"><IconCompass width={18} height={18} /> Travel Planner</div>
        <div className="topbar-actions">
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
            <IconLogout width={15} height={15} /> <span className="btn-label">Sign out</span>
          </button>
        </div>
      </header>

      <main className="main-content">
        <div className="page-header" data-reveal>
          <div>
            <div className="page-eyebrow">Trip log</div>
            <h1 className="page-title">
              My projects
              <span>{projects.length} {projects.length === 1 ? 'trip' : 'trips'} planned</span>
            </h1>
          </div>
          <div className="page-actions">
            <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => setModal('create')}>
              <IconPlus width={16} height={16} /> New project
            </button>
          </div>
        </div>

        <FlightPath className="page-flightpath" data-reveal height={64} />

        {projects.length > 1 && (
          <input
            className="search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search trips…"
            aria-label="Search trips"
          />
        )}

        {loading ? (
          <div className="spinner" />
        ) : (
          <div className="tickets-grid">
            {projects.length === 0 && (
              <div className="empty-state" data-reveal>
                <IconCompass className="empty-state-icon" />
                <div className="empty-state-title">No trips yet</div>
                <p className="empty-state-sub">Create your first travel project to get started.</p>
              </div>
            )}
            {projects.length > 0 && shown.length === 0 && (
              <div className="empty-state">
                <div className="empty-state-title">Nothing found</div>
                <p className="empty-state-sub">No trips match “{query}”.</p>
              </div>
            )}
            {shown.map((p) => {
              const count = p.places?.length ?? 0;
              const visited = p.places?.filter((pl) => pl.visited).length ?? 0;
              return (
                <div key={p.id} className="ticket-card" data-reveal onClick={() => navigate(`/projects/${p.id}`)}>
                  <div className="ticket-main">
                    <div className="ticket-photo">
                      {p.cover_url ? (
                        <img
                          src={p.cover_url}
                          alt={p.name}
                          onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                        />
                      ) : null}
                      <div className="ticket-photo-placeholder" style={{ display: p.cover_url ? 'none' : 'flex' }}>
                        <IconCompass width={30} height={30} />
                      </div>
                    </div>
                    <div className="ticket-body">
                      <div className="ticket-name">{p.name}</div>
                      {p.description && <div className="ticket-desc">{p.description}</div>}
                      <div className="ticket-meta">
                        <span className="ticket-meta-item"><IconPin /> {count} / 10</span>
                        {p.start_date && (
                          <span className="ticket-meta-item"><IconCalendar /> {formatDate(p.start_date)}</span>
                        )}
                      </div>
                      {count > 0 && (
                        <div className="ticket-progress" title={`${visited} of ${count} places visited`}>
                          <span style={{ width: `${(visited / count) * 100}%` }} />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="ticket-perforation">
                    <div className="ticket-stub">
                      <span className={`stamp ${p.is_completed ? 'stamp-completed' : 'stamp-planned'}`}>
                        {p.is_completed ? 'Completed' : 'Planned'}
                      </span>
                      <div className="ticket-places">
                        {String(count).padStart(2, '0')}
                        <small>places</small>
                      </div>
                      <div className="ticket-stub-actions">
                        <button className="btn btn-ghost btn-icon" title="Edit" onClick={(e) => { e.stopPropagation(); setModal(p); }}>
                          <IconEdit width={15} height={15} />
                        </button>
                        <button className="btn btn-ghost btn-icon" title="Delete" onClick={(e) => handleDelete(e, p.id)}>
                          <IconTrash width={15} height={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {modal && (
        <ProjectModal project={modal === 'create' ? null : modal} onClose={() => setModal(null)} onSaved={load} />
      )}
    </div>
  );
}
