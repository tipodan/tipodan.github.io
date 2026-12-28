/**
 * Training module: read-only workout log from Supabase.
 *
 * Reads sessions and their exercise sets (joined with exercises and workouts)
 * using the public anon key + Row Level Security (SELECT-only policy).
 * The anon key is public by design; write access must stay disabled via RLS.
 */
const Training = (() => {
  // --- Supabase config (public anon key — safe to expose with RLS enabled) ---
  const SUPABASE_URL = 'https://pffckihaqogqzmkqjccs.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_kk2v4bYVtwoBzzMTRQJSlA_K6C25TiP';

  let client = null;

  function getClient() {
    if (client) return client;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('Supabase SDK not loaded');
    }
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return client;
  }

  // --- Data loading ---
  // Fetch sessions with workout name and nested sets + exercise name.
  async function fetchSessions() {
    const sb = getClient();
    const { data, error } = await sb
      .from('sessions')
      .select(`
        id,
        date,
        notes,
        workouts ( name ),
        exercise_sets (
          set_number,
          reps,
          weight,
          exercises ( name, muscle_group )
        )
      `)
      .order('date', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  // --- Formatting helpers ---
  function formatWeight(w) {
    if (w === null || w === undefined) return 'BW'; // bodyweight
    return `${Number(w).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}<span class="unit-kg"> kg</span>`;
  }

  // Combined "reps × peso" cell (e.g. "8×90 kg", or "10×BW" for bodyweight).
  function formatSet(s) {
    return `${s.reps}×${formatWeight(s.weight)}`;
  }

  // --- Flatten sessions into one row per (session, exercise) ---
  // Each row: { date, exercise, sets: Map<set_number, set> }.
  function buildRows(sessions) {
    const rows = [];
    for (const session of sessions) {
      const byExercise = new Map();
      for (const s of session.exercise_sets || []) {
        const name = s.exercises ? s.exercises.name : '(desconocido)';
        if (!byExercise.has(name)) byExercise.set(name, new Map());
        byExercise.get(name).set(s.set_number, s);
      }
      for (const [exercise, sets] of byExercise) {
        rows.push({ date: session.date, exercise, sets });
      }
    }
    return rows;
  }

  // --- Rendering ---
  function render(container, allRows, initialExercise) {
    let sortDir = 'desc';       // date sort direction
    let filter = null;          // null = all; else { type: 'exercise'|'date', value }
    let progressChart = null;   // Chart.js instance for exercise progress
    let chartEnabled = window.innerWidth > 900; // auto-on on desktop, off on mobile

    container.innerHTML = `
      <div class="training-filter-bar" id="trainingFilterBar" style="display:none">
        <span id="trainingFilterText"></span>
        <button type="button" id="trainingClearFilter" class="training-clear">× quitar</button>
        <label class="training-chart-toggle" id="trainingChartToggle" style="display:none">
          <input type="checkbox" id="trainingChartCheck" ${chartEnabled ? 'checked' : ''}>
          chart
        </label>
      </div>
      <div class="training-progress" id="trainingProgress" style="display:none">
        <canvas id="trainingProgressChart"></canvas>
      </div>
      <table class="flights-table training-table">
        <thead></thead>
        <tbody></tbody>
      </table>`;

    const thead = container.querySelector('thead');
    const tbody = container.querySelector('tbody');
    const filterBar = container.querySelector('#trainingFilterBar');
    const filterText = container.querySelector('#trainingFilterText');
    const progressEl = container.querySelector('#trainingProgress');
    const chartToggleLabel = container.querySelector('#trainingChartToggle');
    const chartCheck = container.querySelector('#trainingChartCheck');

    chartCheck.addEventListener('change', () => {
      chartEnabled = chartCheck.checked;
      if (filter && filter.type === 'exercise') {
        if (chartEnabled) {
          renderProgressChart(filter.value);
        } else {
          progressEl.style.display = 'none';
          if (progressChart) { progressChart.destroy(); progressChart = null; }
        }
      }
    });
    const progressCanvas = container.querySelector('#trainingProgressChart');

    // Build progress chart for the currently filtered exercise.
    function renderProgressChart(exerciseName) {
      // Gather all rows for this exercise, sorted by date ascending.
      const exerciseRows = allRows
        .filter(r => r.exercise === exerciseName)
        .slice()
        .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

      // Compute two metrics per session (ignoring BW sets where weight is null):
      //  - Volumen total movido = Σ (reps × peso)
      //  - Peso medio por repetición = volumen total / Σ reps
      const points = exerciseRows.map(r => {
        let volume = 0;      // Σ reps × peso
        let totalReps = 0;   // Σ reps (solo series con peso)
        for (const s of r.sets.values()) {
          if (s.weight === null || s.weight === undefined) continue; // ignora BW
          const reps = Number(s.reps) || 0;
          volume += reps * Number(s.weight);
          totalReps += reps;
        }
        const avgPerRep = totalReps > 0 ? volume / totalReps : null;
        return { date: r.date, volume, avgPerRep };
      }).filter(p => p.avgPerRep !== null);

      if (points.length < 2) {
        progressEl.style.display = 'none';
        if (progressChart) { progressChart.destroy(); progressChart = null; }
        return;
      }

      progressEl.style.display = 'block';
      if (progressChart) progressChart.destroy();

      progressChart = new Chart(progressCanvas, {
        type: 'line',
        data: {
          labels: points.map(p => p.date),
          datasets: [
            {
              label: 'Total volume (kg)',
              data: points.map(p => p.volume),
              yAxisID: 'yVolume',
              borderColor: '#2980b9',
              backgroundColor: 'rgba(41,128,185,0.08)',
              borderWidth: 1.5,
              pointRadius: 3,
              pointBackgroundColor: '#2980b9',
              tension: 0.3,
              fill: true,
            },
            {
              label: 'Avg weight/rep (kg)',
              data: points.map(p => p.avgPerRep),
              yAxisID: 'yAvg',
              borderColor: '#e67e22',
              backgroundColor: 'rgba(230,126,34,0.08)',
              borderWidth: 1.5,
              pointRadius: 3,
              pointBackgroundColor: '#e67e22',
              tension: 0.3,
              fill: false,
            }
          ]
        },
        options: {
          responsive: true,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              display: true,
              labels: { font: { family: 'Montserrat, sans-serif', size: 10 }, color: '#333' }
            },
            title: {
              display: true,
              text: `${exerciseName} — total volume and avg weight/rep`,
              font: { family: 'Montserrat, sans-serif', size: 11, weight: '700' },
              color: '#333',
              padding: { bottom: 10 }
            },
            tooltip: {
              callbacks: {
                label: ctx => {
                  const v = ctx.parsed.y;
                  return ctx.dataset.yAxisID === 'yVolume'
                    ? `Total volume: ${v.toLocaleString('en-US', { maximumFractionDigits: 0 })} kg`
                    : `Avg weight/rep: ${v.toFixed(1)} kg`;
                }
              }
            }
          },
          scales: {
            x: {
              ticks: { font: { size: 10 }, maxRotation: 45 },
              grid: { display: false }
            },
            yVolume: {
              type: 'linear',
              position: 'left',
              title: { display: true, text: 'Volume (kg)', font: { size: 10 }, color: '#2980b9' },
              ticks: { font: { size: 10 } },
              grid: { color: '#eee' }
            },
            yAvg: {
              type: 'linear',
              position: 'right',
              title: { display: true, text: 'Avg weight/rep (kg)', font: { size: 10 }, color: '#e67e22' },
              ticks: { font: { size: 10 } },
              grid: { drawOnChartArea: false }
            }
          }
        }
      });
    }

    // Toggle a filter: clicking the active one clears it.
    function setFilter(type, value) {
      if (filter && filter.type === type && filter.value === value) {
        filter = null;
      } else {
        filter = { type, value };
      }
      // Show progress chart only when filtering by exercise and chart is enabled.
      if (filter && filter.type === 'exercise') {
        chartToggleLabel.style.display = '';
        if (chartEnabled) {
          renderProgressChart(filter.value);
        }
      } else {
        chartToggleLabel.style.display = 'none';
        progressEl.style.display = 'none';
        if (progressChart) { progressChart.destroy(); progressChart = null; }
      }
      renderTable();
    }

    function updateFilterBar() {
      if (filter) {
        const label = filter.type === 'date' ? 'Date' : 'Exercise';
        filterText.innerHTML = `${label}: <strong>${filter.value}</strong>`;
        filterBar.style.display = 'block';
      } else {
        filterBar.style.display = 'none';
      }
    }

    function renderTable() {
      const filtered = filter
        ? allRows.filter(r => r[filter.type] === filter.value)
        : allRows;

      const sorted = filtered.slice().sort((a, b) => {
        if (a.date < b.date) return sortDir === 'asc' ? -1 : 1;
        if (a.date > b.date) return sortDir === 'asc' ? 1 : -1;
        return a.exercise.localeCompare(b.exercise, 'es');
      });

      // Dynamic "Set N" columns based on the visible rows' max set count.
      let maxSets = 0;
      for (const r of sorted) {
        if (r.sets.size > maxSets) maxSets = r.sets.size;
      }

      const serieHeaders = [];
      for (let n = 1; n <= maxSets; n++) {
        serieHeaders.push(`<th>Set ${n}</th>`);
      }
      const arrow = sortDir === 'asc' ? '▲' : '▼';
      thead.innerHTML = `
        <tr>
          <th id="trainingDateHeader" class="training-sortable">Date <span class="sort-arrow">${arrow}</span></th>
          <th>Exercise</th>
          ${serieHeaders.join('')}
        </tr>`;

      if (!sorted.length) {
        tbody.innerHTML = `<tr><td colspan="${2 + maxSets}" class="training-empty">No results.</td></tr>`;
      } else {
        tbody.innerHTML = sorted.map((r, i) => {
          const cells = [];
          for (let n = 1; n <= maxSets; n++) {
            const s = r.sets.get(n);
            cells.push(s
              ? `<td>${formatSet(s)}</td>`
              : '<td class="training-empty">–</td>');
          }
          // Mark the first row of each date group (except the very first) to
          // draw a visual separator between sessions.
          const isNewSession = i > 0 && sorted[i - 1].date !== r.date;
          const rowClass = isNewSession ? ' class="training-session-start"' : '';
          return `
            <tr${rowClass}>
              <td class="training-date clickable" data-date="${r.date}">${r.date}</td>
              <td class="training-exercise clickable" data-exercise="${r.exercise}">${r.exercise}</td>
              ${cells.join('')}
            </tr>`;
        }).join('');
      }

      // Re-bind the (re-rendered) date header to toggle sort direction.
      thead.querySelector('#trainingDateHeader').addEventListener('click', () => {
        sortDir = sortDir === 'asc' ? 'desc' : 'asc';
        renderTable();
      });

      // Click a date cell → filter by that session's date (click again clears).
      tbody.querySelectorAll('td.training-date.clickable').forEach(td => {
        td.addEventListener('click', () => setFilter('date', td.dataset.date));
      });

      // Click an exercise name → filter by it (click again clears).
      tbody.querySelectorAll('td.training-exercise.clickable').forEach(td => {
        td.addEventListener('click', () => setFilter('exercise', td.dataset.exercise));
      });

      updateFilterBar();
    }

    container.querySelector('#trainingClearFilter').addEventListener('click', () => {
      filter = null;
      chartToggleLabel.style.display = 'none';
      progressEl.style.display = 'none';
      if (progressChart) { progressChart.destroy(); progressChart = null; }
      renderTable();
    });

    // Apply an initial exercise filter when navigated to from the Plan page.
    if (initialExercise && allRows.some(r => r.exercise === initialExercise)) {
      setFilter('exercise', initialExercise);
    } else {
      renderTable();
    }
  }
  async function init(container, initialExercise) {
    container.innerHTML = '<p>Cargando entrenos…</p>';
    try {
      const sessions = await fetchSessions();
      const rows = buildRows(sessions);
      if (!rows.length) {
        container.innerHTML = '<p>No hay sesiones registradas todavía.</p>';
        return;
      }
      render(container, rows, initialExercise);
    } catch (err) {
      console.error('[Training] load failed:', err);
      container.innerHTML = `<p class="training-error">No se pudieron cargar los entrenos: ${err.message}</p>`;
    }
  }

  // --- Plan: fetch workout templates with sets_plan ---
  async function fetchPlan() {
    const sb = getClient();
    const { data, error } = await sb
      .from('workout_exercises')
      .select(`
        position,
        sets_plan,
        workouts ( id, name ),
        exercises ( name, muscle_group )
      `)
      .order('position', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  function renderPlan(container, rows) {
    // Group by workout, sorted by workout id ascending
    const workouts = new Map();
    const sorted = rows.slice().sort((a, b) => (a.workouts?.id ?? 0) - (b.workouts?.id ?? 0));
    for (const row of sorted) {
      const wName = row.workouts?.name || '—';
      const wId   = row.workouts?.id;
      if (!workouts.has(wId)) workouts.set(wId, { name: wName, exercises: [] });
      workouts.get(wId).exercises.push({
        name:      row.exercises?.name || '—',
        muscle:    row.exercises?.muscle_group || '',
        sets_plan: row.sets_plan || '',
        position:  row.position,
      });
    }

    const cards = [...workouts.values()].map(w => {
      const rows = w.exercises.map(ex => `
        <tr>
          <td class="plan-exercise"><a href="#/training/${encodeURIComponent(ex.name)}" class="plan-exercise-link">${ex.name}</a>${ex.muscle ? `<span class="plan-muscle">${ex.muscle}</span>` : ''}</td>
          <td class="plan-sets">${ex.sets_plan || '—'}</td>
        </tr>`).join('');
      return `
        <div class="plan-card">
          <h2 class="plan-workout-name">${w.name}</h2>
          <table class="plan-table">
            <thead>
              <tr>
                <th>Exercise</th>
                <th>Plan</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    }).join('');

    container.innerHTML = cards || '<p>No hay entrenamientos planificados.</p>';
  }

  async function initPlan(container) {
    container.innerHTML = '<p>Cargando plan…</p>';
    try {
      const rows = await fetchPlan();
      renderPlan(container, rows);
    } catch (err) {
      console.error('[Training] plan load failed:', err);
      container.innerHTML = `<p class="training-error">No se pudo cargar el plan: ${err.message}</p>`;
    }
  }

  // ===========================================================================
  //  Session registration (write path)
  //  Flow: pick workout + date → create session (INSERT) → fill a 6-set grid
  //  per exercise → "Guardar sesión" upserts the filled sets → "Cerrar sesión"
  //  upserts and closes the panel. Requires anon INSERT/UPDATE policies on
  //  `sessions` and `exercise_sets`.
  // ===========================================================================

  const SETS_PER_EXERCISE = 3;

  // Fetch the workout templates (id + name) for the workout selector.
  async function fetchWorkouts() {
    const sb = getClient();
    const { data, error } = await sb
      .from('workouts')
      .select('id, name')
      .order('id', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  // Fetch the exercises that make up a given workout, ordered by position.
  async function fetchWorkoutExercises(workoutId) {
    const sb = getClient();
    const { data, error } = await sb
      .from('workout_exercises')
      .select(`
        position,
        sets_plan,
        exercises ( id, name, muscle_group )
      `)
      .eq('workout_id', workoutId)
      .order('position', { ascending: true });
    if (error) throw error;
    return (data || []).map(row => ({
      id: row.exercises ? row.exercises.id : null,
      name: row.exercises ? row.exercises.name : '(desconocido)',
      muscle: row.exercises ? row.exercises.muscle_group : '',
      setsPlan: row.sets_plan || '',
    }));
  }

  // For a set of exercises, fetch the sets (reps/weight by set_number) from the
  // most recent prior session where each exercise was logged. Used to prefill
  // an empty session's grid. Excludes the current session. Returns
  // Map<exerciseId, Map<setNumber, { reps, weight }>>.
  async function fetchLastSetsByExercise(exerciseIds, excludeSessionId) {
    const result = new Map();
    if (!exerciseIds.length) return result;

    const sb = getClient();
    let query = sb
      .from('exercise_sets')
      .select(`
        exercise_id,
        set_number,
        reps,
        weight,
        session_id,
        sessions ( id, date )
      `)
      .in('exercise_id', exerciseIds)
      .order('date', { ascending: false, foreignTable: 'sessions' })
      .order('session_id', { ascending: false })
      .order('set_number', { ascending: true });
    if (excludeSessionId != null) {
      query = query.neq('session_id', excludeSessionId);
    }

    const { data, error } = await query;
    if (error) throw error;

    // Rows arrive newest-session-first; keep only the first session seen per
    // exercise (its most recent prior session).
    const chosenSession = new Map(); // exerciseId -> session_id kept
    for (const row of data || []) {
      const exId = row.exercise_id;
      if (!chosenSession.has(exId)) chosenSession.set(exId, row.session_id);
      if (chosenSession.get(exId) !== row.session_id) continue;
      if (!result.has(exId)) result.set(exId, new Map());
      result.get(exId).set(row.set_number, { reps: row.reps, weight: row.weight });
    }
    return result;
  }

  // Fetch the whole exercise catalog (for the "add exercise" picker).
  async function fetchCatalogExercises() {
    const sb = getClient();
    const { data, error } = await sb
      .from('exercises')
      .select('id, name, muscle_group')
      .order('name', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  // Insert a new session and return the created row (needs its id for sets).
  async function createSession(workoutId, date) {
    const sb = getClient();
    const { data, error } = await sb
      .from('sessions')
      .insert({ workout_id: workoutId, date })
      .select('id, date')
      .single();
    if (error) throw error;
    return data;
  }

  // Upsert the filled sets for a session. Only sets with a reps value are
  // persisted; empty weight means bodyweight (NULL). Relies on the
  // UNIQUE(session_id, exercise_id, set_number) constraint for merge.
  async function saveSets(sessionId, rows) {
    const payload = [];
    for (const row of rows) {
      for (let n = 1; n <= SETS_PER_EXERCISE; n++) {
        const cell = row.sets[n];
        if (!cell || cell.reps === '' || cell.reps === null || cell.reps === undefined) {
          continue; // skip sets without reps
        }
        if (Number(cell.reps) < 1) {
          continue; // skip sets with 0 (or fewer) reps
        }
        payload.push({
          session_id: sessionId,
          exercise_id: row.exerciseId,
          set_number: n,
          reps: Number(cell.reps),
          weight: cell.weight === '' || cell.weight === null || cell.weight === undefined
            ? null
            : Number(cell.weight),
        });
      }
    }
    if (!payload.length) return 0;

    const sb = getClient();
    const { error } = await sb
      .from('exercise_sets')
      .upsert(payload, { onConflict: 'session_id,exercise_id,set_number' });
    if (error) throw error;
    return payload.length;
  }

  // Mark a session as closed by stamping finished_at. Requires anon UPDATE on
  // `sessions` and the finished_at TIMESTAMPTZ column.
  async function finishSession(sessionId) {
    const sb = getClient();
    const { error } = await sb
      .from('sessions')
      .update({ finished_at: new Date().toISOString() })
      .eq('id', sessionId);
    if (error) throw error;
  }

  // Find the most recent not-yet-closed session (finished_at IS NULL), if any,
  // together with its already-saved sets. Returns null when none is open.
  async function fetchOpenSession() {
    const sb = getClient();
    const { data, error } = await sb
      .from('sessions')
      .select(`
        id,
        date,
        workout_id,
        workouts ( name ),
        exercise_sets ( exercise_id, set_number, reps, weight, exercises ( id, name, muscle_group ) )
      `)
      .is('finished_at', null)
      .order('date', { ascending: false })
      .order('id', { ascending: false })
      .limit(1);
    if (error) throw error;
    return (data && data.length) ? data[0] : null;
  }

  // --- Register panel rendering ---
  // When `openSession` is provided, the panel resumes that session: it skips
  // the workout/date setup and preloads the exercises + already-saved sets.
  function renderRegister(container, workouts, onClose, openSession) {
    let sessionId = null;      // set once the session is created / resumed
    let exercises = [];        // [{ id, name, muscle }]
    // Preloaded sets for a resumed session: Map<exerciseId, Map<setNumber,{reps,weight}>>
    let prefillSets = new Map();
    // Reference values from each exercise's last logged session (not persisted):
    // Map<exerciseId, Map<setNumber,{reps,weight}>>. Used to prefill weights,
    // zero out reps, and show the last reps in parentheses next to each set.
    let lastSets = new Map();

    const workoutOptions = workouts
      .map(w => `<option value="${w.id}">${w.name}</option>`)
      .join('');
    const today = new Date().toISOString().slice(0, 10);

    const resumeInfo = openSession
      ? `<div class="register-resume">Reanudando sesión del
           <strong>${openSession.date}</strong>
           ${openSession.workouts && openSession.workouts.name ? `— ${openSession.workouts.name}` : ''}</div>`
      : '';

    container.innerHTML = `
      <div class="register-panel">
        ${resumeInfo}
        <div class="register-setup" id="registerSetup"${openSession ? ' style="display:none"' : ''}>
          <label class="register-field">
            Entreno
            <select id="registerWorkout">${workoutOptions}</select>
          </label>
          <label class="register-field">
            Fecha
            <input type="date" id="registerDate" value="${today}">
          </label>
          <button type="button" id="registerCreate" class="register-btn">Guardar</button>
          <button type="button" id="registerCancel" class="register-btn register-btn-secondary">Cancelar</button>
          <span class="training-error" id="registerSetupError"></span>
        </div>
        <div class="register-sets" id="registerSets" style="display:none"></div>
      </div>`;

    const setupEl = container.querySelector('#registerSetup');
    const setsEl = container.querySelector('#registerSets');
    const setupError = container.querySelector('#registerSetupError');

    container.querySelector('#registerCancel')
      .addEventListener('click', () => onClose());

    container.querySelector('#registerCreate').addEventListener('click', async () => {
      setupError.textContent = '';
      const workoutId = Number(container.querySelector('#registerWorkout').value);
      const date = container.querySelector('#registerDate').value;
      if (!workoutId || !date) {
        setupError.textContent = 'Elige entreno y fecha.';
        return;
      }
      const createBtn = container.querySelector('#registerCreate');
      createBtn.disabled = true;
      try {
        const [session, exs] = await Promise.all([
          createSession(workoutId, date),
          fetchWorkoutExercises(workoutId),
        ]);
        sessionId = session.id;
        exercises = exs;
        // New session has no saved sets. Load each exercise's last logged
        // session as reference: prefill weights, zero reps, show last reps in
        // parentheses. Values are not persisted until the user saves.
        lastSets = await fetchLastSetsByExercise(
          exercises.map(ex => ex.id).filter(id => id != null),
          sessionId,
        );
        setupEl.style.display = 'none';
        renderSetsGrid();
      } catch (err) {
        console.error('[Training] create session failed:', err);
        setupError.textContent = `No se pudo crear la sesión: ${err.message}`;
        createBtn.disabled = false;
      }
    });

    // Resume an open session: load its exercises and preload saved sets.
    async function resume(session) {
      sessionId = session.id;
      prefillSets = new Map();
      for (const s of session.exercise_sets || []) {
        if (!prefillSets.has(s.exercise_id)) prefillSets.set(s.exercise_id, new Map());
        prefillSets.get(s.exercise_id).set(s.set_number, { reps: s.reps, weight: s.weight });
      }
      setsEl.innerHTML = '<p>Cargando sesión…</p>';
      setsEl.style.display = 'block';
      try {
        exercises = await fetchWorkoutExercises(session.workout_id);
        // Append exercises added on top of the template that already have
        // saved sets in this session.
        for (const s of session.exercise_sets || []) {
          if (s.exercises && !exercises.some(ex => ex.id === s.exercise_id)) {
            exercises.push({
              id: s.exercise_id,
              name: s.exercises.name,
              muscle: s.exercises.muscle_group || '',
              setsPlan: '',
            });
          }
        }
        // Always load reference values from each exercise's last prior session
        // (for the parenthesised last-reps hint and, when this session has no
        // saved sets, to prefill weights and zero the reps).
        lastSets = await fetchLastSetsByExercise(
          exercises.map(ex => ex.id).filter(id => id != null),
          sessionId,
        );
        renderSetsGrid();
      } catch (err) {
        console.error('[Training] resume session failed:', err);
        setsEl.innerHTML = `<p class="training-error">No se pudo reanudar la sesión: ${err.message}</p>`;
      }
    }

    // Build the per-exercise grid of 6 (reps, weight) inputs.
    function renderSetsGrid() {
      const headerCols = [];
      for (let n = 1; n <= SETS_PER_EXERCISE; n++) {
        headerCols.push(`<th colspan="2">Serie ${n}</th>`);
      }
      const subCols = [];
      for (let n = 1; n <= SETS_PER_EXERCISE; n++) {
        subCols.push('<th>reps</th><th>kg</th>');
      }

      const bodyRows = exercises.map(ex => {
        const saved = prefillSets.get(ex.id);
        const last = lastSets.get(ex.id);
        const cells = [];
        for (let n = 1; n <= SETS_PER_EXERCISE; n++) {
          const cell = saved ? saved.get(n) : null;
          const lastCell = last ? last.get(n) : null;
          const hasSaved = cell && cell.reps != null;
          // reps: saved value if present; else 0 when there's history; else empty
          const repsVal = hasSaved ? cell.reps : (lastCell ? 0 : '');
          // weight: saved value if present; else last logged weight; else empty
          let weightVal = '';
          if (cell && cell.weight != null) weightVal = cell.weight;
          else if (lastCell && lastCell.weight != null) weightVal = lastCell.weight;
          // parenthesised hint: last session's reps (and weight) for this set,
          // always shown. Format: (repsxkg), or (reps) when there was no weight.
          let lastRepsHint = '';
          if (lastCell && lastCell.reps != null) {
            const hintText = lastCell.weight != null
              ? `${lastCell.reps}x${lastCell.weight}`
              : `${lastCell.reps}`;
            lastRepsHint = `<span class="register-last-reps">(${hintText})</span>`;
          }
          cells.push(`
            <td class="register-cell-reps"><input type="number" min="0" step="1" class="register-reps"
                       data-exercise="${ex.id}" data-set="${n}" value="${repsVal}" placeholder="reps"></td>
            <td class="register-cell-weight"><input type="number" min="0" step="0.25" class="register-weight"
                       data-exercise="${ex.id}" data-set="${n}" value="${weightVal}" placeholder="kg">${lastRepsHint}</td>`);
        }
        // Collapse state (mobile only): start collapsed when the number of
        // already-saved sets with reps >= 1 matches the series count from the
        // plan (e.g. "3x12" -> 3). The arrow is always shown.
        const planSeries = parseInt((ex.setsPlan || '').match(/\d+/)?.[0] ?? '', 10);
        let filledCount = 0;
        if (saved) {
          for (const [, c] of saved) {
            if (c && c.reps != null && Number(c.reps) >= 1) filledCount++;
          }
        }
        const startCollapsed = Number.isFinite(planSeries) && planSeries > 0
          && filledCount === planSeries;
        return `
          <tr class="register-row${startCollapsed ? ' register-row--collapsed' : ''}">
            <td class="register-exercise">${ex.name}${(ex.muscle || ex.setsPlan) ? `<span class="register-meta">${ex.muscle ? `<span class="plan-muscle">${ex.muscle}</span>` : ''}${ex.setsPlan ? `<span class="register-plan">${ex.setsPlan}</span>` : ''}</span>` : ''}<button type="button" class="register-collapse${startCollapsed ? '' : ' open'}" aria-label="Colapsar ejercicio"></button></td>
            ${cells.join('')}
          </tr>`;
      }).join('');

      setsEl.style.display = 'block';
      setsEl.innerHTML = `
        <div class="register-sets-scroll">
          <table class="flights-table register-table">
            <thead>
              <tr><th rowspan="2" class="register-exercise-head">Ejercicio</th>${headerCols.join('')}</tr>
              <tr>${subCols.join('')}</tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
        <div class="register-actions">
          <button type="button" id="registerAddExercise" class="register-btn register-btn-secondary">+ Añadir ejercicio</button>
          <button type="button" id="registerSave" class="register-btn">Guardar sesión</button>
          <button type="button" id="registerFinish" class="register-btn register-btn-secondary">Cerrar sesión</button>
          <span class="register-status" id="registerStatus"></span>
        </div>`;

      setsEl.querySelector('#registerAddExercise')
        .addEventListener('click', openExercisePicker);
      setsEl.querySelector('#registerSave')
        .addEventListener('click', () => persist(false));
      setsEl.querySelector('#registerFinish')
        .addEventListener('click', () => persist(true));

      // Collapse/expand an exercise's sets (mobile) via the arrow toggle.
      setsEl.querySelectorAll('.register-collapse').forEach(btn => {
        btn.addEventListener('click', () => {
          const row = btn.closest('.register-row');
          if (!row) return;
          const collapsed = row.classList.toggle('register-row--collapsed');
          btn.classList.toggle('open', !collapsed);
        });
      });
    }

    // Copy the values currently typed in the grid into prefillSets so a
    // re-render does not lose unsaved input.
    function captureGridInputs() {
      setsEl.querySelectorAll('.register-reps, .register-weight').forEach(input => {
        const exId = Number(input.dataset.exercise);
        const n = Number(input.dataset.set);
        if (!prefillSets.has(exId)) prefillSets.set(exId, new Map());
        const cells = prefillSets.get(exId);
        const cell = cells.get(n) || { reps: null, weight: null };
        const raw = input.value.trim();
        const val = raw === '' ? null : Number(raw);
        if (input.classList.contains('register-reps')) cell.reps = val;
        else cell.weight = val;
        cells.set(n, cell);
      });
    }

    // Add a catalog exercise to the current (in-memory) session view.
    async function addExercise(ex) {
      if (exercises.some(e => e.id === ex.id)) return;
      const statusEl = setsEl.querySelector('#registerStatus');
      try {
        const last = await fetchLastSetsByExercise([ex.id], sessionId);
        if (last.has(ex.id)) lastSets.set(ex.id, last.get(ex.id));
      } catch (err) {
        console.error('[Training] load last sets failed:', err);
        if (statusEl) {
          statusEl.className = 'register-status training-error';
          statusEl.textContent = `No se pudo cargar el histórico: ${err.message}`;
        }
      }
      captureGridInputs();
      exercises.push({
        id: ex.id,
        name: ex.name,
        muscle: ex.muscle_group || '',
        setsPlan: '',
      });
      renderSetsGrid();
    }

    // Catalog loaded once, on first open of the picker.
    let catalog = null;

    // Modal with a name search and the catalog exercises not yet in the session.
    async function openExercisePicker() {
      const backdrop = document.createElement('div');
      backdrop.className = 'register-modal-backdrop';
      backdrop.innerHTML = `
        <div class="register-modal" role="dialog" aria-modal="true" aria-label="Añadir ejercicio">
          <input type="search" class="register-modal-search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio">
          <ul class="register-modal-list"><li class="register-modal-empty">Cargando…</li></ul>
          <div class="register-actions">
            <button type="button" class="register-btn register-btn-secondary register-modal-close">Cerrar</button>
          </div>
        </div>`;
      document.body.appendChild(backdrop);

      const close = () => backdrop.remove();
      const listEl = backdrop.querySelector('.register-modal-list');
      const searchEl = backdrop.querySelector('.register-modal-search');
      backdrop.querySelector('.register-modal-close').addEventListener('click', close);
      backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
      backdrop.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

      function renderList() {
        const q = searchEl.value.trim().toLowerCase();
        const items = catalog.filter(ex =>
          !exercises.some(e => e.id === ex.id) && ex.name.toLowerCase().includes(q));
        listEl.innerHTML = '';
        if (!items.length) {
          listEl.innerHTML = '<li class="register-modal-empty">Sin resultados.</li>';
          return;
        }
        for (const ex of items) {
          const li = document.createElement('li');
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'register-modal-item';
          btn.textContent = ex.name;
          if (ex.muscle_group) {
            const m = document.createElement('span');
            m.className = 'plan-muscle';
            m.textContent = ex.muscle_group;
            btn.appendChild(m);
          }
          btn.addEventListener('click', () => { close(); addExercise(ex); });
          li.appendChild(btn);
          listEl.appendChild(li);
        }
      }

      try {
        if (!catalog) catalog = await fetchCatalogExercises();
        renderList();
        searchEl.addEventListener('input', renderList);
        searchEl.focus();
      } catch (err) {
        console.error('[Training] load catalog failed:', err);
        listEl.innerHTML = '';
        const li = document.createElement('li');
        li.className = 'register-modal-empty training-error';
        li.textContent = `No se pudo cargar el catálogo: ${err.message}`;
        listEl.appendChild(li);
      }
    }

    // Collect the grid values into rows and upsert them.
    async function persist(close) {
      const statusEl = setsEl.querySelector('#registerStatus');
      statusEl.className = 'register-status';
      statusEl.textContent = 'Guardando…';

      const byExercise = new Map();
      for (const ex of exercises) {
        byExercise.set(ex.id, { exerciseId: ex.id, sets: {} });
      }
      setsEl.querySelectorAll('.register-reps').forEach(input => {
        const exId = Number(input.dataset.exercise);
        const n = Number(input.dataset.set);
        if (!byExercise.has(exId)) return;
        byExercise.get(exId).sets[n] = byExercise.get(exId).sets[n] || {};
        byExercise.get(exId).sets[n].reps = input.value.trim();
      });
      setsEl.querySelectorAll('.register-weight').forEach(input => {
        const exId = Number(input.dataset.exercise);
        const n = Number(input.dataset.set);
        if (!byExercise.has(exId)) return;
        byExercise.get(exId).sets[n] = byExercise.get(exId).sets[n] || {};
        byExercise.get(exId).sets[n].weight = input.value.trim();
      });

      try {
        const saved = await saveSets(sessionId, [...byExercise.values()]);
        if (close) {
          await finishSession(sessionId);
          onClose();
          return;
        }
        statusEl.textContent = `Guardado (${saved} series).`;
      } catch (err) {
        console.error('[Training] save sets failed:', err);
        statusEl.className = 'register-status training-error';
        statusEl.textContent = `No se pudo guardar: ${err.message}`;
      }
    }

    // If resuming an open session, skip setup and load it immediately.
    if (openSession) {
      resume(openSession);
    }
  }

  async function initRegister(container, onClose, openSession) {
    container.innerHTML = '<p>Cargando entrenos…</p>';
    try {
      const workouts = await fetchWorkouts();
      if (!workouts.length) {
        container.innerHTML = '<p>No hay entrenos disponibles.</p>';
        return;
      }
      renderRegister(container, workouts, onClose, openSession);
    } catch (err) {
      console.error('[Training] register init failed:', err);
      container.innerHTML = `<p class="training-error">No se pudo abrir el registro: ${err.message}</p>`;
    }
  }

  // ===========================================================================
  //  Stats: aggregate metrics computed client-side from the sessions log.
  //  Gym cost model: GYM_ANNUAL_COST is spread evenly (GYM_ANNUAL_COST / 12
  //  per month). The current year is prorated by months elapsed (incl. the
  //  current one), so €/session is comparable while the year is in progress.
  // ===========================================================================

  const GYM_ANNUAL_COST = 600;
  const GYM_MONTHLY_COST = GYM_ANNUAL_COST / 12;
  const GYM_START_MONTH = { 2026: 9 }; // year -> first membership month (0-based; 9 = October)
  const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  // 'YYYY-MM-DD' -> Date at local midnight (avoids UTC shifts of new Date(str)).
  function parseDay(str) {
    const [y, m, d] = String(str).slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function monthKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  // Monday of the week containing d, as a day-number (for week arithmetic).
  function weekIndex(d) {
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return Math.round(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) / (7 * 86400000));
  }

  const fmtNum = (n, max = 0) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: max });
  const fmtEur = (n) => `${Number(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

  function computeStats(sessions, planNames = [], today = new Date()) {
    // Only sessions that actually have sets count as trained sessions.
    const list = sessions
      .filter(s => (s.exercise_sets || []).length)
      .map(s => {
        const date = parseDay(s.date);
        let volume = 0;
        const exercises = new Set();
        for (const st of s.exercise_sets) {
          if (st.weight != null) volume += (Number(st.reps) || 0) * Number(st.weight);
          if (st.exercises) exercises.add(st.exercises.name);
        }
        return { date, workout: s.workouts?.name || '—', volume, sets: s.exercise_sets, exercises };
      })
      .sort((a, b) => a.date - b.date);

    if (!list.length) return null;

    const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const curMonth = monthKey(todayMid);
    const prev = new Date(todayMid.getFullYear(), todayMid.getMonth() - 1, 1);
    const prevMonth = monthKey(prev);
    const year = todayMid.getFullYear();

    // Sessions per month, from the first session's month until the current one.
    const perMonth = new Map();
    const cursor = new Date(list[0].date.getFullYear(), list[0].date.getMonth(), 1);
    const end = new Date(todayMid.getFullYear(), todayMid.getMonth(), 1);
    while (cursor <= end) {
      perMonth.set(monthKey(cursor), { sessions: 0, volume: 0, sets: 0, year: cursor.getFullYear(), month: cursor.getMonth() });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    for (const s of list) {
      const m = perMonth.get(monthKey(s.date));
      if (!m) continue;
      m.sessions += 1;
      m.volume += s.volume;
      m.sets += s.sets.length;
    }

    // Gym membership start month (0-based) per year; sessions/costs before it
    // are ignored in the yearly cost metrics (2026: membership starts in October).
    const gymStartMonth = GYM_START_MONTH[year] ?? 0;
    const sessionsYear = list.filter(s => s.date.getFullYear() === year && s.date.getMonth() >= gymStartMonth).length;
    const monthsElapsed = Math.max(1, todayMid.getMonth() - gymStartMonth + 1);
    const costYearToDate = GYM_MONTHLY_COST * monthsElapsed;
    const projectedYearSessions = sessionsYear / monthsElapsed * 12;

    // Weekly streaks: consecutive ISO weeks with at least one session.
    const weeks = [...new Set(list.map(s => weekIndex(s.date)))].sort((a, b) => a - b);
    let best = 1, run = 1;
    for (let i = 1; i < weeks.length; i++) {
      run = weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1;
      best = Math.max(best, run);
    }
    // Current streak: still alive if last trained week is this or last week.
    const thisWeek = weekIndex(todayMid);
    let current = 0;
    if (weeks[weeks.length - 1] >= thisWeek - 1) {
      current = 1;
      for (let i = weeks.length - 1; i > 0 && weeks[i] === weeks[i - 1] + 1; i--) current++;
    }

    // Rolling window: sessions per week over the last 4 weeks.
    const since = new Date(todayMid); since.setDate(since.getDate() - 28);
    const last28 = list.filter(s => s.date > since && s.date <= todayMid).length;

    const count = (keyFn) => {
      const map = new Map();
      for (const s of list) for (const k of keyFn(s)) map.set(k, (map.get(k) || 0) + 1);
      return [...map.entries()].sort((a, b) => b[1] - a[1]);
    };
    const byExercise = count(s => s.exercises);

    const lastSession = list[list.length - 1];
    const daysSinceLast = Math.round((todayMid - lastSession.date) / 86400000);

    const cur = perMonth.get(curMonth);
    const prv = perMonth.get(prevMonth);
    const activeMonths = [...perMonth.values()].filter(m => m.sessions > 0);

    // --- Per-exercise progress ---
    // Metric per session: best estimated 1RM (Epley) of its sets; for
    // bodyweight exercises (no weight) it falls back to the max reps.
    // Trend: least-squares slope over time, expressed as % of the mean per month.
    // Assisted exercises (e.g. "Dominadas asistidas") are inverse: the logged
    // weight is the assistance, so LOWER is better. For them the per-session
    // value is the lowest assistance (ties: irrelevant) and trends are flipped.
    const isInverse = (name) => /asistid|assist/i.test(name);
    const series = new Map(); // name -> [{ t, v }] (ascending by date)
    for (const s of list) {
      const best = new Map();
      for (const st of s.sets) {
        if (!st.exercises) continue;
        const reps = Number(st.reps) || 0;
        if (!reps) continue;
        const name = st.exercises.name;
        if (isInverse(name)) {
          const a = st.weight != null ? Number(st.weight) : 0;
          if (!best.has(name) || a < best.get(name)) best.set(name, a);
          continue;
        }
        const v = st.weight != null && Number(st.weight) > 0
          ? Number(st.weight) * (1 + reps / 30)
          : reps;
        if (v > (best.get(name) || 0)) best.set(name, v);
      }
      for (const [name, v] of best) {
        if (!series.has(name)) series.set(name, []);
        series.get(name).push({ t: s.date.getTime() / 86400000, v });
      }
    }
    const MIN_SESSIONS = 4;
    // One row per exercise of the current plan. Exercises without enough
    // history (or no variation in time) keep metrics = null.
    const progress = [];
    for (const name of planNames) {
      const pts = series.get(name) || [];
      const n = pts.length;
      const row = { name, sessions: n, pctPerMonth: null, sinceBest: null, changePct: null };
      progress.push(row);
      if (n < MIN_SESSIONS) continue;
      const inverse = isInverse(name);
      const dir = inverse ? -1 : 1; // +1 when higher is better, -1 when lower is better
      const mt = pts.reduce((a, p) => a + p.t, 0) / n;
      const mv = pts.reduce((a, p) => a + p.v, 0) / n;
      let num = 0, den = 0;
      for (const p of pts) { num += (p.t - mt) * (p.v - mv); den += (p.t - mt) ** 2; }
      if (!den || !mv) continue; // all sessions on the same day, or no data
      const pctPerMonth = dir * (num / den) * 30 / mv * 100;
      // Sessions since the best value was last matched/beaten.
      const maxV = inverse ? Math.min(...pts.map(p => p.v)) : Math.max(...pts.map(p => p.v));
      let sinceBest = 0;
      for (let i = n - 1; i >= 0 && (inverse ? pts[i].v > maxV + 1e-9 : pts[i].v < maxV * 0.9999); i--) sinceBest++;
      const first = pts[0].v, last = pts[n - 1].v;
      row.pctPerMonth = pctPerMonth;
      row.sinceBest = sinceBest;
      row.changePct = first ? dir * (last - first) / first * 100 : 0;
    }
    // Best trend first; exercises without metrics go last (more sessions first).
    progress.sort((a, b) => {
      if ((a.pctPerMonth == null) !== (b.pctPerMonth == null)) return a.pctPerMonth == null ? 1 : -1;
      if (a.pctPerMonth != null) return b.pctPerMonth - a.pctPerMonth;
      return b.sessions - a.sessions;
    });

    return {
      total: list.length,
      first: list[0].date,
      lastDate: lastSession.date,
      daysSinceLast,
      thisMonth: cur ? cur.sessions : 0,
      lastMonth: prv ? prv.sessions : 0,
      avgPerMonth: list.length / perMonth.size,
      avgPerWeekRecent: last28 / 4,
      sessionsYear,
      costMonthsElapsed: monthsElapsed,
      costStartMonth: gymStartMonth,
      year,
      currentMonthLabel: `${MONTH_NAMES[todayMid.getMonth()]} ${year}`,
      projectedYearSessions,
      costPerSessionYear: sessionsYear ? costYearToDate / sessionsYear : null,
      costPerSessionProjected: projectedYearSessions ? GYM_ANNUAL_COST / projectedYearSessions : null,
      costPerSessionThisMonth: cur && cur.sessions ? GYM_MONTHLY_COST / cur.sessions : null,
      totalVolume: list.reduce((a, s) => a + s.volume, 0),
      avgVolumePerSession: list.reduce((a, s) => a + s.volume, 0) / list.length,
      streakCurrent: current,
      streakBest: best,
      bestMonth: activeMonths.reduce((b, m) => (!b || m.sessions > b.sessions ? m : b), null),
      topExercises: byExercise,
      progress,
      minSessions: MIN_SESSIONS,
      perMonth,
    };
  }

  function renderStats(container, st) {
    const kpi = (label, value, sub = '') => `
      <div class="stats-kpi">
        <div class="stats-kpi-value">${value}</div>
        <div class="stats-kpi-label">${label}</div>
        ${sub ? `<div class="stats-kpi-sub">${sub}</div>` : ''}
      </div>`;
    const eur = (v) => (v == null ? '—' : fmtEur(v));
    const monthLabel = (m) => `${MONTH_NAMES[m.month]} ${m.year}`;

    const monthRows = [...st.perMonth.values()].reverse().slice(0, 12).map(m => `
      <tr>
        <td>${monthLabel(m)}</td>
        <td class="stats-num">${m.sessions}</td>
        <td class="stats-num">${m.sessions ? eur(GYM_MONTHLY_COST / m.sessions) : '—'}</td>
        <td class="stats-num">${fmtNum(m.volume)}<span class="unit-kg"> kg</span></td>
      </tr>`).join('');

    const topList = (items, unit) => items.map(([name, n]) => `
      <li><a href="#/training/${encodeURIComponent(name)}" class="plan-exercise-link">${name}</a><span class="stats-num">${n} ${unit}</span></li>`).join('');

    const signed = (n, d = 1) => `${n > 0 ? '+' : ''}${fmtNum(n, d)}`;
    // Sortable progress table. Rows without a value for the sorted column
    // (shown as —) always go last. Default: %/mes descending.
    const progressCols = [
      { key: 'name', label: 'Ejercicio', num: false, firstDir: 'asc' },
      { key: 'pctPerMonth', label: '%/mes', num: true, firstDir: 'desc' },
      { key: 'changePct', label: 'Total', num: true, firstDir: 'desc' },
      { key: 'sinceBest', label: 'Sin récord', num: true, firstDir: 'desc' },
    ];
    const progressSort = { key: 'pctPerMonth', dir: 'desc' };
    const progressRows = (items) => items.map(p => `
          <tr>
            <td><a href="#/training/${encodeURIComponent(p.name)}" class="plan-exercise-link">${p.name}</a><span class="plan-muscle">${p.sessions} sesiones</span></td>
            <td class="stats-num">${p.pctPerMonth == null ? '—' : `${signed(p.pctPerMonth)}%`}</td>
            <td class="stats-num">${p.changePct == null ? '—' : `${signed(p.changePct, 0)}%`}</td>
            <td class="stats-num">${p.sinceBest == null ? '—' : `${p.sinceBest} ses.`}</td>
          </tr>`).join('');
    const sortedProgress = () => {
      const { key, dir } = progressSort;
      const sign = dir === 'asc' ? 1 : -1;
      return st.progress.slice().sort((a, b) => {
        const av = a[key], bv = b[key];
        if ((av == null) !== (bv == null)) return av == null ? 1 : -1;
        if (av == null) return b.sessions - a.sessions;
        const c = typeof av === 'string' ? av.localeCompare(bv, 'es') : av - bv;
        return c * sign || a.name.localeCompare(b.name, 'es');
      });
    };
    const progressTable = () => st.progress.length ? `
      <table class="plan-table">
        <thead><tr>${progressCols.map(c => `<th class="training-sortable${c.num ? ' stats-num' : ''}" data-key="${c.key}">${c.label} <span class="sort-arrow">${progressSort.key === c.key ? (progressSort.dir === 'asc' ? '▲' : '▼') : ''}</span></th>`).join('')}</tr></thead>
        <tbody>${progressRows(sortedProgress())}</tbody>
      </table>` : '<p>Sin datos suficientes todavía.</p>';
    const bindProgressSort = () => {
      container.querySelectorAll('#statsProgress th[data-key]').forEach(th => {
        th.addEventListener('click', () => {
          const col = progressCols.find(c => c.key === th.dataset.key);
          progressSort.dir = progressSort.key === col.key
            ? (progressSort.dir === 'asc' ? 'desc' : 'asc')
            : col.firstDir;
          progressSort.key = col.key;
          container.querySelector('#statsProgress').innerHTML = progressTable();
          bindProgressSort();
        });
      });
    };

    container.innerHTML = `
      <div class="stats-kpis">
        ${kpi('Sesiones totales', fmtNum(st.total), `desde ${st.first.toLocaleDateString('es-ES')}`)}
        ${kpi('Este mes', st.thisMonth, `mes anterior: ${st.lastMonth}`)}
        ${kpi('Media mensual', fmtNum(st.avgPerMonth, 1), `${fmtNum(st.avgPerWeekRecent, 1)} /semana (últimas 4)`)}
        ${kpi('Último entreno', st.daysSinceLast === 0 ? 'hoy' : `hace ${st.daysSinceLast} d`, st.lastDate.toLocaleDateString('es-ES'))}
        ${kpi(`€ / sesión (mes actual: ${st.currentMonthLabel})`, eur(st.costPerSessionThisMonth), `${fmtNum(GYM_MONTHLY_COST, 2)} €/mes de cuota · ${st.thisMonth} sesiones`)}
        ${kpi(`€ / sesión (${st.year})`, eur(st.costPerSessionYear), `${MONTH_NAMES[st.costStartMonth]}–${MONTH_NAMES[st.costStartMonth + st.costMonthsElapsed - 1]} ${st.year}: ${st.sessionsYear} sesiones`)}
        ${kpi(`€ / sesión (proyección ${st.year})`, eur(st.costPerSessionProjected), `${fmtNum(GYM_ANNUAL_COST)} € / ${fmtNum(st.projectedYearSessions)} sesiones (ritmo desde ${MONTH_NAMES[st.costStartMonth]})`)}
        ${kpi('Racha semanal', `${st.streakCurrent} sem`, `mejor: ${st.streakBest} sem`)}
        ${kpi('Volumen total', `${fmtNum(st.totalVolume)}<span class="unit-kg"> kg</span>`, `${fmtNum(st.avgVolumePerSession)} kg/sesión`)}
        ${kpi('Mejor mes', st.bestMonth ? `${st.bestMonth.sessions}` : '—', st.bestMonth ? monthLabel(st.bestMonth) : '')}
      </div>

      <div class="training-progress"><canvas id="statsMonthlyChart"></canvas></div>

      <h2 class="plan-workout-name">Progreso por ejercicio</h2>
      <div id="statsProgress">${progressTable()}</div>
      <p class="stats-note">Progreso = 1RM estimado (Epley) de la mejor serie de cada sesión; en ejercicios sin peso, repeticiones máximas; en dominadas asistidas, la asistencia mínima (menos es mejor). %/mes es la pendiente de la tendencia, Total compara primera y última sesión, Sin récord son las sesiones desde el último máximo. Se listan los ejercicios del plan actual; con menos de ${st.minSessions} sesiones no hay métricas (—).</p>

      <div class="stats-columns">
        <div>
          <h2 class="plan-workout-name">Últimos 12 meses</h2>
          <table class="plan-table">
            <thead><tr><th>Mes</th><th class="stats-num">Sesiones</th><th class="stats-num">€/sesión</th><th class="stats-num">Volumen</th></tr></thead>
            <tbody>${monthRows}</tbody>
          </table>
        </div>
        <div>
          <h2 class="plan-workout-name">Ejercicios más frecuentes</h2>
          <ul class="stats-list">${topList(st.topExercises, 'ses.')}</ul>
        </div>
      </div>`;

    // Monthly sessions bar chart (Chart.js is already loaded by the Data view).
    bindProgressSort();
    if (window.Chart) {
      const months = [...st.perMonth.values()].slice(-12);
      new window.Chart(container.querySelector('#statsMonthlyChart'), {
        type: 'line',
        data: {
          labels: months.map(monthLabel),
          datasets: [{
            label: 'Sesiones / mes',
            data: months.map(m => m.sessions),
            borderColor: '#333',
            backgroundColor: '#333',
            borderWidth: 2,
            pointRadius: 3,
            tension: 0.25,
          }],
        },
        options: {
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        },
      });
    }
  }

  async function initStats(container) {
    container.innerHTML = '<p>Calculando estadísticas…</p>';
    try {
      const [sessions, plan] = await Promise.all([fetchSessions(), fetchPlan()]);
      const planNames = [...new Set(plan.map(r => r.exercises?.name).filter(Boolean))];
      const st = computeStats(sessions, planNames);
      if (!st) {
        container.innerHTML = '<p>No hay sesiones registradas todavía.</p>';
        return;
      }
      renderStats(container, st);
    } catch (err) {
      console.error('[Training] stats failed:', err);
      container.innerHTML = `<p class="training-error">No se pudieron calcular las estadísticas: ${err.message}</p>`;
    }
  }

  return { init, initPlan, initRegister, initStats, fetchOpenSession };
})();
