import React, { useEffect, useRef, useState } from 'react';

const statuses = ['Backlog', 'Playing', 'Completed'];
const emptyForm = { title: '', genre: '', platformId: '', status: 'Backlog', rating: '' };
const emptyFilters = { platformId: '', status: '', genre: '' };

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || error.message || `Request failed (${response.status})`);
  }
  return response.status === 204 ? null : response.json();
}

function GameTable({ games, actions }) {
  return <div className="table-scroll"><table>
    <thead><tr><th>Title</th><th>Genre</th><th>Platform</th><th>Status</th><th>Rating</th>
      {actions && <th>Actions</th>}</tr></thead>
    <tbody>{games.length === 0
      ? <tr><td className="empty" colSpan={actions ? 6 : 5}>No games match. Add a game or try different filters.</td></tr>
      : games.map(game => <tr key={game.id}>
        <td className="game-title">{game.title}</td><td>{game.genre}</td><td>{game.platform.name}</td>
        <td><span className={`status ${game.status.toLowerCase()}`}>{game.status}</span></td>
        <td>{game.rating == null ? <span className="muted">Unrated</span> : `${game.rating} / 10`}</td>
        {actions && <td>{actions(game)}</td>}
      </tr>)}</tbody>
  </table></div>;
}

export default function App() {
  const [games, setGames] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [genres, setGenres] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [report, setReport] = useState(null);
  const [ratingOrder, setRatingOrder] = useState('desc');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const titleInput = useRef(null);

  async function load() {
    const [gameRows, platformRows, genreRows] = await Promise.all([
      request('/api/games'), request('/api/platforms'), request('/api/games/genres'),
    ]);
    setGames(gameRows);

    // Both platform dropdowns below are populated from this database-backed endpoint.
    setPlatforms(platformRows);
    setGenres(genreRows);
    setFilters(current => current.genre && !genreRows.includes(current.genre)
      ? { ...current, genre: '' } : current);
  }

  useEffect(() => {
    load().catch(error => setError(error.message)).finally(() => setLoading(false));
  }, []);

  useEffect(() => { if (formOpen) titleInput.current?.focus(); }, [formOpen, editingId]);

  async function loadReport(selected) {
    const query = new URLSearchParams(Object.entries(selected).filter(([, value]) => value !== ''));
    const result = await request(`/api/games/report?${query}`);
    setReport(result);
  }

  async function run(action) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  function openForm(game) {
    setEditingId(game?.id ?? null);
    setForm(game ? {
      title: game.title, genre: game.genre, platformId: String(game.platform.id),
      status: game.status, rating: game.rating == null ? '' : String(game.rating),
    } : { ...emptyForm, platformId: String(platforms[0]?.id ?? '') });
    setFormOpen(true); setMessage(''); setError('');
  }

  function save(event) {
    event.preventDefault();
    run(async () => {
      const payload = { ...form, platformId: Number(form.platformId),
        rating: form.rating === '' ? null : Number(form.rating) };
      await request(editingId == null ? '/api/games' : `/api/games/${editingId}`, {
        method: editingId == null ? 'POST' : 'PUT', body: JSON.stringify(payload),
      });
      setFormOpen(false);
      setMessage(editingId == null ? 'Game added.' : 'Game updated.');
      await load();
    });
  }

  function remove(game) {
    if (!window.confirm(`Delete “${game.title}”?`)) return;
    run(async () => {
      await request(`/api/games/${game.id}`, { method: 'DELETE' });
      if (editingId === game.id) setFormOpen(false);
      setMessage('Game deleted.');
      await load();
    });
  }

  const updateForm = event => setForm({ ...form, [event.target.name]: event.target.value });
  const updateFilter = event => setFilters({ ...filters, [event.target.name]: event.target.value });
  const platformOptions = platforms.map(platform =>
    <option key={platform.id} value={platform.id}>{platform.name}</option>);
  const filtersChanged = appliedFilters && Object.keys(filters).some(key => filters[key] !== appliedFilters[key]);

  return <main>
    <header className="page-header">
      <h1>Video Game Tracker</h1>
    </header>
    {error && <div className="notice error" role="alert">{error}
      <button disabled={busy} onClick={() => run(load)}>Reload data</button></div>}
    {message && <p className="notice success" role="status">{message}</p>}

    <section aria-labelledby="manage-heading" className="panel">
      <div className="section-heading"><div><h2 id="manage-heading">Manage Games</h2>
        <p className="muted">{loading ? 'Loading collection…' : `${games.length} games in your collection`}</p></div>
        <button disabled={loading || busy || platforms.length === 0} onClick={() => openForm()}>+ Add Game</button>
      </div>
      {!loading && platforms.length === 0 && <p className="notice">No platforms available. Check the database setup.</p>}
      {formOpen && <form className="game-form" onSubmit={save} aria-label={editingId == null ? 'Add game' : 'Edit game'}>
        <h3>{editingId == null ? 'Add a game' : 'Edit game'}</h3>
        <fieldset disabled={busy} className="form-grid">
          <label className="wide">Game title<input ref={titleInput} name="title" value={form.title} onChange={updateForm} required maxLength={150} /></label>
          <label>Genre<input name="genre" value={form.genre} onChange={updateForm} required maxLength={50} /></label>
          <label>Platform<select name="platformId" value={form.platformId} onChange={updateForm} required>{platformOptions}</select></label>
          <label>Status<select name="status" value={form.status} onChange={updateForm}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Rating (optional)<input name="rating" type="number" min="1" max="10" step="1" placeholder="Unrated" value={form.rating} onChange={updateForm} /></label>
          <div className="form-actions wide"><button type="submit">{busy ? 'Saving…' : 'Save Game'}</button>
            <button type="button" className="secondary" onClick={() => setFormOpen(false)}>Cancel</button></div>
        </fieldset>
      </form>}
      {!loading && <GameTable games={games} actions={game => <div className="row-actions">
        <button className="text-button" disabled={busy} aria-label={`Edit ${game.title}`} onClick={() => openForm(game)}>Edit</button>
        <button className="text-button danger" disabled={busy} aria-label={`Delete ${game.title}`} onClick={() => remove(game)}>Delete</button>
      </div>} />}
    </section>

    <section aria-labelledby="report-heading" className="panel">
      <div className="section-heading"><h2 id="report-heading">Game Report</h2></div>
      <form onSubmit={event => { event.preventDefault(); run(async () => {
        setReport(null); await loadReport(filters); setAppliedFilters({ ...filters });
      }); }} aria-label="Report filters">
        <fieldset disabled={busy || loading} className="filter-grid">
          <label>Platform<select name="platformId" value={filters.platformId} onChange={updateFilter}>
            <option value="">All platforms</option>{platformOptions}</select></label>
          <label>Status<select name="status" value={filters.status} onChange={updateFilter}>
            <option value="">All statuses</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Genre<select name="genre" value={filters.genre} onChange={updateFilter}>
            <option value="">All genres</option>
            {genres.map(genre => <option key={genre} value={genre}>{genre}</option>)}
          </select></label>
          <label>Sort by rating<select value={ratingOrder} onChange={event => setRatingOrder(event.target.value)}>
            <option value="desc">Highest to lowest</option>
            <option value="asc">Lowest to highest</option>
          </select></label>
          <button type="submit">{busy ? 'Please wait…' : 'Generate Report'}</button>
          <button type="button" className="secondary" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
        </fieldset>
      </form>
      {report ? <div className="report-results" aria-live="polite">
        {filtersChanged && <p className="muted">Filters changed. Generate the report to apply them.</p>}
        <div className="statistics"><div><span>Matching games</span><strong>{report.totalGames}</strong></div>
          <div><span>Average rating · rated games only</span><strong>{report.averageRating == null ? 'Unrated' : `${report.averageRating.toFixed(2)} / 10`}</strong></div></div>
        <GameTable games={[...report.games].sort((a, b) => {
          // Keep unrated games last in both directions; do not change report membership or statistics. and
          if (a.rating == null) return b.rating == null ? 0 : 1;
          if (b.rating == null) return -1;
          return ratingOrder === 'asc' ? a.rating - b.rating : b.rating - a.rating;
        })} />
      </div> : busy && <p className="report-placeholder">Updating report…</p>}
    </section>
  </main>;
}

