/**
 * Client-side SPA Router for QR Code Studio Pro
 */

const ROUTE_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Overview of your local QR workspace',
  },
  create: {
    title: 'Create QR Code',
    subtitle: 'Design, customize, and export scannable QR codes',
  },
  designs: {
    title: 'My QR Designs',
    subtitle: 'Saved QR configurations stored in your browser',
  },
  templates: {
    title: 'QR Templates',
    subtitle: 'Explore curated QR presets across 6 categories',
  },
  analytics: {
    title: 'Analytics',
    subtitle: 'Local workspace creation insights & distribution',
  },
  activity: {
    title: 'Activity Center',
    subtitle: 'Timeline of saved designs, exports, and template events',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Default styling preferences and LocalStorage management',
  },
  help: {
    title: 'Help & Documentation',
    subtitle: 'Best practices, QR formats, and keyboard shortcuts',
  },
};

export function initRouter(onRouteChange) {
  const navigate = (route, params = {}) => {
    const validRoute = ROUTE_META[route] ? route : 'dashboard';

    // Update active view
    document.querySelectorAll('.view').forEach((el) => {
      el.classList.toggle('active', el.dataset.view === validRoute);
    });

    // Update sidebar active state
    document.querySelectorAll('.nav-item[data-route]').forEach((el) => {
      el.classList.toggle('active', el.dataset.route === validRoute);
    });

    // Update topbar title & breadcrumb
    const titleEl = document.getElementById('page-title');
    const crumbEl = document.getElementById('breadcrumb-current');
    if (titleEl) titleEl.textContent = ROUTE_META[validRoute].title;
    if (crumbEl) crumbEl.textContent = ROUTE_META[validRoute].title;

    // Close mobile drawer if open
    document.getElementById('app-shell')?.classList.remove('mobile-nav-open');

    if (window.location.hash !== `#${validRoute}`) {
      history.replaceState(null, '', `#${validRoute}`);
    }

    if (typeof onRouteChange === 'function') {
      onRouteChange(validRoute, params);
    }
  };

  // Bind sidebar links
  document.querySelectorAll('[data-route]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.route);
    });
  });

  // Handle browser hash changes
  window.addEventListener('hashchange', () => {
    const hashRoute = window.location.hash.replace('#', '').trim() || 'dashboard';
    navigate(hashRoute);
  });

  const initial = window.location.hash.replace('#', '').trim() || 'dashboard';
  navigate(initial);

  return { navigate };
}
