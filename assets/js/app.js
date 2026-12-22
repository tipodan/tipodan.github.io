/**
 * Main application: data loading, navigation rendering, and view orchestration.
 */
const App = (() => {
  let siteData = null;
  let moviesData = null;
  let flightsData = null;
  let momentsData = null;
  const $main = () => document.getElementById('main');
  const $nav = () => document.getElementById('nav');

  // --- Data loading ---
  async function loadData() {
    const [site, movies, flights, moments] = await Promise.all([
      fetch('./data/site.json').then(r => r.json()),
      fetch('./data/movies.json').then(r => r.json()),
      fetch('./data/flights.json').then(r => r.json()),
      fetch('./data/moments.json').then(r => r.json())
    ]);
    siteData = site;
    moviesData = movies;
    flightsData = flights;
    momentsData = moments;
  }

  function getYears() {
    const years = [...new Set(moviesData.map(m => m.year))];
    return years.sort((a, b) => b - a);
  }

  function getMoviesByYear(year) {
    return moviesData.filter(m => m.year === year);
  }

  // --- Navigation ---

  function renderNav(activeRoute) {
    const years = getYears();
    const ul = document.createElement('ul');

    // Helper: creates a detached submenu <li> (flex-basis:100% in mobile)
    // that lives as a sibling of its parent <li> in the <ul>.
    function makeSubLi(submenuUl) {
      const subLi = document.createElement('li');
      subLi.className = 'nav-submenu-row';
      subLi.appendChild(submenuUl);
      return subLi;
    }

    // Helper: toggle open/closed a sibling-level submenu row.
    // Closes any other open submenu first.
    const submenus = []; // filled after creation: [{ subLi, submenuUl, toggle }]
    function toggleSubmenu(subLi, submenuUl, toggle) {
      const isOpen = !submenuUl.classList.contains('nav-submenu--open');
      // Close all submenus
      for (const s of submenus) {
        s.submenuUl.classList.remove('nav-submenu--open');
        s.subLi.classList.remove('nav-submenu-row--open');
        s.toggle.classList.remove('open');
      }
      // Open the clicked one if it was closed
      if (isOpen) {
        submenuUl.classList.add('nav-submenu--open');
        subLi.classList.add('nav-submenu-row--open');
        toggle.classList.add('open');
      }
    }

    // BTC
    const btcLi = document.createElement('li');
    const isBtcActive = activeRoute === '/btc';
    btcLi.innerHTML = `<a href="#/btc" class="${isBtcActive ? 'on' : ''}">BTC</a>`;

    // Flights
    const flightsLi = document.createElement('li');
    const isFlightsSection = activeRoute.startsWith('/flights');
    flightsLi.innerHTML = `<a href="#" class="nav-toggle ${isFlightsSection ? 'open' : ''}">Flights</a>`;
    const flightsSub = document.createElement('ul');
    flightsSub.classList.add('nav-submenu');
    if (isFlightsSection) flightsSub.classList.add('nav-submenu--open');
    const flightRoutes = [
      { label: 'All flights', route: '#/flights' },
      { label: 'By year', route: '#/flights/by-year' },
      { label: 'Airlines', route: '#/flights/airlines' }
    ];
    for (const fr of flightRoutes) {
      const li = document.createElement('li');
      const isActive = `#${activeRoute}` === fr.route;
      li.innerHTML = `<a href="${fr.route}" class="${isActive ? 'on' : ''}">${fr.label}</a>`;
      flightsSub.appendChild(li);
    }
    const flightsSubLi = makeSubLi(flightsSub);
    if (isFlightsSection) flightsSubLi.classList.add('nav-submenu-row--open');
    flightsLi.querySelector('.nav-toggle').addEventListener('click', (e) => {
      e.preventDefault();
      toggleSubmenu(flightsSubLi, flightsSub, flightsLi.querySelector('.nav-toggle'));
    });
    submenus.push({ subLi: flightsSubLi, submenuUl: flightsSub, toggle: flightsLi.querySelector('.nav-toggle') });

    // Movies
    const moviesLi = document.createElement('li');
    const isMoviesSection = activeRoute.startsWith('/movies');
    moviesLi.innerHTML = `<a href="#" class="nav-toggle ${isMoviesSection ? 'open' : ''}">Movies</a>`;
    const moviesSub = document.createElement('ul');
    moviesSub.classList.add('nav-submenu');
    if (isMoviesSection) moviesSub.classList.add('nav-submenu--open');

    const allLi = document.createElement('li');
    const isAllActive = activeRoute === '/movies';
    allLi.innerHTML = `<a href="#/movies" class="${isAllActive ? 'on' : ''}">All</a>`;
    moviesSub.appendChild(allLi);

    for (const y of years) {
      const li = document.createElement('li');
      const route = `#/movies/${y}`;
      const isActive = activeRoute === `/movies/${y}` || activeRoute.startsWith(`/movies/${y}/`);
      li.innerHTML = `<a href="${route}" class="${isActive ? 'on' : ''}">${y}</a>`;
      moviesSub.appendChild(li);
    }
    const moviesSubLi = makeSubLi(moviesSub);
    if (isMoviesSection) moviesSubLi.classList.add('nav-submenu-row--open');
    moviesLi.querySelector('.nav-toggle').addEventListener('click', (e) => {
      e.preventDefault();
      toggleSubmenu(moviesSubLi, moviesSub, moviesLi.querySelector('.nav-toggle'));
    });
    submenus.push({ subLi: moviesSubLi, submenuUl: moviesSub, toggle: moviesLi.querySelector('.nav-toggle') });

    // Moments
    const momentsLi = document.createElement('li');
    const isMomentsActive = activeRoute === '/moments';
    momentsLi.innerHTML = `<a href="#/moments" class="${isMomentsActive ? 'on' : ''}">Moments [WIP]</a>`;

    // Ideas
    const ideasLi = document.createElement('li');
    const isIdeasActive = activeRoute === '/ideas';
    ideasLi.innerHTML = `<a href="#/ideas" class="${isIdeasActive ? 'on' : ''}">Ideas</a>`;

    // Training (with submenu: Data / Plan / Register)
    const trainingLi = document.createElement('li');
    const isTrainingSection = activeRoute.startsWith('/training') || activeRoute === '/plan';
    trainingLi.innerHTML = `<a href="#" class="nav-toggle ${isTrainingSection ? 'open' : ''}">Training</a>`;
    const trainingSub = document.createElement('ul');
    trainingSub.classList.add('nav-submenu');
    if (isTrainingSection) trainingSub.classList.add('nav-submenu--open');
    const trainingRoutes = [
      { label: 'Data', route: '#/training/data' },
      { label: 'Plan', route: '#/training/plan' },
      { label: 'Stats', route: '#/training/stats' },
      { label: 'Register', route: '#/training/register' }
    ];
    for (const tr of trainingRoutes) {
      const li = document.createElement('li');
      const isActive = `#${activeRoute}` === tr.route;
      li.innerHTML = `<a href="${tr.route}" class="${isActive ? 'on' : ''}">${tr.label}</a>`;
      trainingSub.appendChild(li);
    }
    const trainingSubLi = makeSubLi(trainingSub);
    if (isTrainingSection) trainingSubLi.classList.add('nav-submenu-row--open');
    trainingLi.querySelector('.nav-toggle').addEventListener('click', (e) => {
      e.preventDefault();
      toggleSubmenu(trainingSubLi, trainingSub, trainingLi.querySelector('.nav-toggle'));
    });
    submenus.push({ subLi: trainingSubLi, submenuUl: trainingSub, toggle: trainingLi.querySelector('.nav-toggle') });

    // Other (always last)
    const otherLi = document.createElement('li');
    const isOtherActive = activeRoute === '/other';
    otherLi.innerHTML = `<a href="#/other" class="${isOtherActive ? 'on' : ''}">Other</a>`;

    // Top-level items + their submenu rows as siblings in the flex container
    ul.appendChild(btcLi);
    ul.appendChild(flightsLi);
    ul.appendChild(flightsSubLi);   // submenu row, hidden until open
    ul.appendChild(ideasLi);
    // ul.appendChild(momentsLi);   // Moments hidden (route disabled in init)
    ul.appendChild(moviesLi);
    ul.appendChild(moviesSubLi);    // submenu row, hidden until open
    ul.appendChild(trainingLi);
    ul.appendChild(trainingSubLi);  // submenu row, hidden until open
    ul.appendChild(otherLi);

    const nav = $nav();
    nav.innerHTML = '';
    nav.appendChild(ul);
  }

  // --- Views ---
  function renderHome() {
    renderNav('/');
    $main().innerHTML = '';
    document.title = siteData.title;
  }

  function renderMoviesAll() {
    renderNav('/movies');
    const movies = [...moviesData].reverse();
    const posters = movies.map(m => `
      <a href="#/movies/${m.year}/${m.slug}" class="poster-thumb" title="${m.name} (${m.year})">
        <img data-src="./assets/images/movies/${m.year}/thumbs/${m.slug}.jpg"
             alt="${m.name}"
             class="poster-lazy">
      </a>`).join('');

    $main().innerHTML = `
      <div id="film" class="section">
        <div class="poster-grid">${posters}</div>
      </div>`;
    document.title = `All Movies | ${siteData.title}`;

    // Lazy load with Intersection Observer
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const img = entry.target;
          img.src = img.dataset.src;
          observer.unobserve(img);
        }
      }
    }, { rootMargin: '200px' });

    document.querySelectorAll('.poster-lazy').forEach(img => observer.observe(img));
  }

  function renderMovieList(year) {
    renderNav(`/movies/${year}`);
    const movies = getMoviesByYear(parseInt(year));
    if (!movies.length) {
      $main().innerHTML = '<p>No movies found for this year.</p>';
      return;
    }

    // Movie of the Year header
    let motyHtml = '';
    let motySlug = null;
    const motySlugConfig = siteData.movieOfTheYear && siteData.movieOfTheYear[year];
    if (motySlugConfig) {
      motySlug = motySlugConfig;
      const motyMovie = movies.find(m => m.slug === motySlug);
      if (motyMovie) {
        motyHtml = `
          <div class="moty-header">
            <h2 class="moty-title"><a href="#/movies/${year}/${motySlug}" class="moty-title-link">🏆 Movie of the Year</a></h2>
            <article class="clear no-feature">
              <div class="flexslider">
                <ul class="slides">
                  <li style="display:list-item;">
                    <img src="./assets/images/movies/${year}/${motySlug}.jpg"
                         data-full-src="./assets/images/movies/${year}/${motySlug}.jpg"
                         alt="${motyMovie.name}">
                  </li>
                </ul>
              </div>
            </article>
          </div>`;
      }
    }

    const bullets = movies.map(m => {
      const isActive = m.slug === motySlug;
      return `<li${isActive ? ' class="on"' : ''}><a href="#/movies/${year}/${m.slug}" title="${m.name}"><h1>${m.name}</h1></a></li>`;
    }).join('\n');

    $main().innerHTML = `
      <div id="film" class="section">
        ${motyHtml}
        <nav class="nav-projects"><ul>${bullets}</ul></nav>
      </div>`;
    document.title = `${year} | ${siteData.title}`;
    if (motyHtml) initFullscreen();
  }

  function renderMovieDetail(year, slug) {
    renderNav(`/movies/${year}`);
    const movies = getMoviesByYear(parseInt(year));
    const movie = movies.find(m => m.slug === slug);
    if (!movie) {
      $main().innerHTML = '<p>Movie not found.</p>';
      return;
    }

    const bullets = movies.map(m => {
      const isActive = m.slug === slug;
      return `<li${isActive ? ' class="on"' : ''}><a href="#/movies/${year}/${m.slug}" title="${m.name}"><h1>${m.name}</h1></a></li>`;
    }).join('\n');

    $main().innerHTML = `
      <div id="film" class="section">
        <article class="clear no-feature">
          <div class="flexslider">
            <ul class="slides">
              <li style="display:list-item;">
                <img src="./assets/images/movies/${year}/${slug}.jpg"
                     data-full-src="./assets/images/movies/${year}/${slug}.jpg"
                     alt="${movie.name}">
              </li>
            </ul>
          </div>
        </article>
        <nav class="nav-projects"><ul>${bullets}</ul></nav>
      </div>`;
    document.title = `${movie.name} | ${siteData.title}`;
    initFullscreen();
  }

  function renderOther() {
    renderNav('/other');
    $main().innerHTML = `
      <div id="contact" class="section">
        <article class="clear no-feature">
          <div class="flexslider">
            <ul class="slides">
              <li style="display:list-item;">
                <img src="./assets/images/dicaprio.png"
                     data-full-src="./assets/images/dicaprio.png"
                     alt="">
              </li>
              <li style="display:list-item;">
                <img src="./assets/images/pitt.png"
                     data-full-src="./assets/images/pitt.png"
                     alt="">
              </li>
            </ul>
          </div>
        </article>
      </div>`;
    document.title = `Other | ${siteData.title}`;
    initFullscreen();
  }

  // --- Ideas view ---
  function renderIdeas() {
    renderNav('/ideas');
    $main().innerHTML = `
      <div id="contact" class="section">
        <h1 class="page-title">Ideas</h1>
        <ul class="ideas-list">
          <li><a href="https://medium.com/@vishalpriyadarshi/understanding-the-java-contended-annotation-reducing-false-sharing-for-better-concurrency-deeac5dd1df0" target="_blank" rel="noopener">@Contended</a> — Java annotation that pads a field so it sits on its own cache line, preventing false sharing.</li>
          <li><a href="https://medium.com/@kaustubh.saha/longadder-e7d4ea79f54f" target="_blank" rel="noopener">LongAdder</a> — High-contention alternative to AtomicLong that spreads the count across multiple cells and sums them on read.</li>
          <li><a href="https://mechanical-sympathy.blogspot.com/2011/07/false-sharing.html" target="_blank" rel="noopener">False sharing</a> — Performance hit when threads write to distinct variables that share the same cache line, forcing constant invalidations.</li>
          <li>JMH — Java Microbenchmark Harness: a framework for writing reliable JVM microbenchmarks, handling warmup and compiler optimizations.</li>
        </ul>
      </div>`;
    document.title = `Ideas | ${siteData.title}`;
  }

  // --- Training: Data view (sessions table + filters + progress chart) ---
  function renderTraining(initialExercise) {
    renderNav('/training/data');
    $main().innerHTML = `
      <div id="contact" class="section training-view">
        <h1 class="page-title">Training — Data</h1>
        <div id="trainingContent"></div>
      </div>`;
    document.title = `Training | ${siteData.title}`;
    Training.init(document.getElementById('trainingContent'), initialExercise);
  }

  // --- Training: Register session view (dedicated route) ---
  function renderRegisterSession() {
    renderNav('/training/register');
    $main().innerHTML = `
      <div id="contact" class="section training-view">
        <h1 class="page-title">Training — Register</h1>
        <div id="trainingRegister"></div>
      </div>`;
    document.title = `Training | ${siteData.title}`;

    const registerEl = document.getElementById('trainingRegister');

    // When a session is closed/cancelled, go to the Data view.
    const onClose = () => Router.navigate('/training/data');

    // If an open session exists, resume it; otherwise start a new one.
    Training.fetchOpenSession()
      .then(openSession => Training.initRegister(registerEl, onClose, openSession))
      .catch(err => {
        console.error('[Training] open-session check failed:', err);
        Training.initRegister(registerEl, onClose, null);
      });
  }

  function renderPlan() {
    renderNav('/training/plan');
    $main().innerHTML = `
      <div id="contact" class="section plan-view">
        <h1 class="page-title">Training — Plan</h1>
        <div id="planContent"></div>
      </div>`;
    document.title = `Plan | ${siteData.title}`;
    Training.initPlan(document.getElementById('planContent'));
  }

  // --- Training: Stats view ---
  function renderStats() {
    renderNav('/training/stats');
    $main().innerHTML = `
      <div id="contact" class="section training-view">
        <h1 class="page-title">Training — Stats</h1>
        <div id="statsContent"></div>
      </div>`;
    document.title = `Stats | ${siteData.title}`;
    Training.initStats(document.getElementById('statsContent'));
  }

  // --- Moments view ---
  function renderMoments() {
    renderNav('/moments');
    const years = [...momentsData].sort((a, b) => b.year - a.year);

    const sections = years.map(yearGroup => {
      const photos = yearGroup.photos.map(p => `
        <div class="moments-grid-item">
          <img src="./${p.src}" alt="${p.alt}" loading="lazy">
        </div>`).join('');
      return `
        <div class="moments-year-section">
          <h2 class="moments-year-title">${yearGroup.year}</h2>
          <div class="moments-grid">${photos}</div>
        </div>`;
    }).join('');

    $main().innerHTML = `
      <div id="contact" class="section moments-view">
        <h1 class="page-title">Moments [WORK IN PROGRESS]</h1>
        ${sections}
      </div>`;
    document.title = `Moments | ${siteData.title}`;
    initMomentsFullscreen();
  }

  function initMomentsFullscreen() {
    const wrapper = document.getElementById('full-frame-wrapper');
    const frameImg = document.getElementById('full-frame').querySelector('img');

    document.querySelectorAll('.moments-grid-item img').forEach(img => {
      img.style.cursor = 'pointer';
      img.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        frameImg.src = img.src;
        wrapper.classList.add('moments-overlay');
        wrapper.style.display = 'block';
        document.body.classList.add('full-frame', 'full-frame-blur');
      });
    });

    function close() {
      wrapper.style.display = 'none';
      wrapper.classList.remove('moments-overlay');
      document.body.classList.remove('full-frame', 'full-frame-blur');
    }

    wrapper.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  // --- Flights views ---
  function renderFlightsAll() {
    renderNav('/flights');
    const flights = flightsData;
    const total = flights.length;
    const cities = new Set();
    const airlines = new Set();
    flights.forEach(f => { cities.add(f.from); cities.add(f.to); airlines.add(f.airline); });

    $main().innerHTML = `
      <div id="contact" class="section">
        <h1 class="page-title">All Data</h1>
        <p class="stats-summary">
          <strong>${total}</strong> flights taken since 1994 ·
          <strong>${cities.size}</strong> cities ·
          <strong>${airlines.size}</strong> airlines
        </p>
        <div class="filter-bar" id="filterBar">
          <span class="filter-text" id="filterText"></span>
          <span class="clear-filter" id="clearFilter">✕ Clear filter</span>
        </div>
        <table class="flights-table" id="flightsTable">
          <thead><tr>
            <th data-col="route" class="col-route">Route <span class="sort-arrow"></span></th>
            <th data-col="from">From <span class="sort-arrow"></span></th>
            <th data-col="to">To <span class="sort-arrow"></span></th>
            <th data-col="date">Date <span class="sort-arrow"></span></th>
            <th data-col="airline">Airline <span class="sort-arrow"></span></th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </div>`;
    document.title = `All Flights | ${siteData.title}`;
    Flights.initAllTable(flights, siteData);
  }

  function renderFlightsByYear() {
    renderNav('/flights/by-year');
    $main().innerHTML = `
      <div id="contact" class="section">
        <h1 class="page-title">Data by Year</h1>
        <table class="year-table" id="yearTable">
          <thead><tr>
            <th data-col="year">Year <span class="sort-arrow"></span></th>
            <th data-col="flights">Flights <span class="sort-arrow"></span></th>
            <th data-col="pct">% <span class="sort-arrow"></span></th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </div>`;
    document.title = `Flights by Year | ${siteData.title}`;
    Flights.initByYearTable(flightsData, siteData);
  }

  function renderFlightsAirlines() {
    renderNav('/flights/airlines');
    $main().innerHTML = `
      <div id="contact" class="section">
        <h1 class="page-title">Airlines</h1>
        <h2>Top 3</h2>
        <div class="top3" id="top3"></div>
        <h2>Distribution</h2>
        <div class="bar-chart" id="barChart"></div>
        <div class="waffle-chart" id="waffleChart"></div>
      </div>`;
    document.title = `Airlines | ${siteData.title}`;
    Flights.initAirlinesChart(flightsData, siteData);
  }

  // --- BTC view ---
  function renderBtc() {
    renderNav('/btc');
    $main().innerHTML = `
      <div id="contact" class="section">
        <h1 class="page-title">Current Bitcoin Market Price</h1>
        <div class="btc-currency-toggle">
          <button class="btc-currency-btn active" data-currency="eur">EUR</button>
          <button class="btc-currency-btn" data-currency="usd">USD</button>
        </div>
        <div class="btc-header">
          <span class="btc-price" id="btc-price">--</span>
          <span class="btc-change" id="btc-change">--</span>
        </div>
        <div class="btc-periods">
          <button class="btc-period-btn" data-days="1">24h</button>
          <button class="btc-period-btn active" data-days="7">7d</button>
          <button class="btc-period-btn" data-days="30">30d</button>
          <button class="btc-period-btn" data-days="90">90d</button>
          <button class="btc-period-btn" data-days="365">1y</button>
        </div>
        <div class="btc-chart-container" id="btc-chart-container">
          <p>Loading chart...</p>
        </div>
      </div>`;
    document.title = `BTC | ${siteData.title}`;
    BTC.init();
  }

  // --- Fullscreen image viewer ---
  function initFullscreen() {
    const wrapper = document.getElementById('full-frame-wrapper');
    const frame = document.getElementById('full-frame');
    const frameImg = frame.querySelector('img');

    document.querySelectorAll('.flexslider img').forEach(img => {
      img.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const src = img.dataset.fullSrc || img.src;
        frameImg.src = src;
        wrapper.style.display = 'block';
        document.body.classList.add('full-frame');
      });
    });

    function close() {
      wrapper.style.display = 'none';
      document.body.classList.remove('full-frame');
    }

    wrapper.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  // --- Init ---
  async function init() {
    await loadData();

    Router.add('/', () => renderHome());
    Router.add('/movies', () => renderMoviesAll());
    Router.add('/movies/:year', ({ year }) => renderMovieList(year));
    Router.add('/movies/:year/:slug', ({ year, slug }) => renderMovieDetail(year, slug));
    Router.add('/flights', () => renderFlightsAll());
    Router.add('/flights/by-year', () => renderFlightsByYear());
    Router.add('/flights/airlines', () => renderFlightsAirlines());
    Router.add('/btc', () => renderBtc());
    Router.add('/other', () => renderOther());
    // Router.add('/moments', () => renderMoments());   // Moments hidden — uncomment to re-enable (and the nav item in renderNav)
    Router.add('/ideas', () => renderIdeas());
    Router.add('/training', () => Router.navigate('/training/data'));
    Router.add('/training/data', () => renderTraining());
    Router.add('/training/plan', () => renderPlan());
    Router.add('/training/stats', () => renderStats());
    Router.add('/training/register', () => renderRegisterSession());
    Router.add('/training/:exercise', ({ exercise }) => renderTraining(exercise));
    // Back-compat: old #/plan route redirects to the new location.
    Router.add('/plan', () => Router.navigate('/training/plan'));
    Router.notFound(() => renderHome());

    Router.start();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
