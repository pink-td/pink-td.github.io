/**
 * Responsive site navigation
 * Based on Modern Web Guidance - navbar pattern
 */

// Handle wide/compact layout based on content fit
function syncLayout() {
  const header = document.querySelector('.site-header');
  const inner = document.querySelector('.header-inner');
  const menu = document.querySelector('.site-menu');
  
  if (!header || !inner || !menu) return;
  
  // Check if content fits
  const fits = inner.scrollWidth <= inner.clientWidth;
  
  header.classList.toggle('is-wide', fits);
  
  // Sync popover attribute
  if (fits) {
    menu.removeAttribute('popover');
  } else {
    menu.setAttribute('popover', 'auto');
  }
}

// Update aria-current for navigation links
function updateCurrentPage() {
  const currentPath = window.location.pathname;
  const links = document.querySelectorAll('.site-menu a');
  
  links.forEach(link => {
    const href = link.getAttribute('href');
    const isActive = href === currentPath || 
                     (currentPath === '/' && href === '/') ||
                     (currentPath.startsWith(href) && href !== '/');
    
    if (isActive && href !== '/') {
      link.setAttribute('aria-current', 'page');
    } else if (href === '/') {
      link.removeAttribute('aria-current');
    }
  });
}

// Initialize
function init() {
  syncLayout();
  updateCurrentPage();
  
  // Re-check on resize
  const resizeObserver = new ResizeObserver(() => {
    syncLayout();
  });
  
  const header = document.querySelector('.site-header');
  if (header) {
    resizeObserver.observe(header);
  }
  
  // Re-check when fonts load
  if (document.fonts) {
    document.fonts.ready.then(() => {
      syncLayout();
    });
  }
}

// Run when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}