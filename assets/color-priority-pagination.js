/**
 * <color-priority-pagination>
 *
 * The collection section prints every product (priority colour first, then the rest) and hides all cards
 * after the first page with the `color-priority-hidden` class. This element turns that long list into pages:
 *   - it shows only the cards of the current page, taken from ?pg=N in the URL,
 *   - it draws the page links with Dawn's own pagination markup and CSS classes,
 *   - it keeps every other URL parameter (filters, sort) when you switch pages.
 *
 * Dawn's facets.js replaces the whole #ProductGridContainer when a filter or sort changes. This element sits
 * inside that container, so a fresh copy is created each time and sets itself up again, starting at page 1
 * because the new URL has no ?pg.
 */

const HIDDEN_CLASS = 'color-priority-hidden';
const PAGE_PARAM = 'pg'; // not "page": Shopify's own `paginate` tag already uses that name

redirectLegacyPageParam();

// An old link such as ?page=2 would ask Shopify for products 251-500, which is an empty page here.
// Forward it to ?pg=2 instead.
function redirectLegacyPageParam() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('page')) return;

  params.set(PAGE_PARAM, params.get('page'));
  params.delete('page');
  window.location.replace(`${window.location.pathname}?${params}${window.location.hash}`);
}

class ColorPriorityPagination extends HTMLElement {
  connectedCallback() {
    // Dawn's facets.js swaps the grid first and updates the address bar a moment later. Waiting one
    // microtask means we read the final URL, so a filter change always lands on page 1.
    queueMicrotask(() => this.setup());
  }

  disconnectedCallback() {
    window.removeEventListener('popstate', this.onPopState);
  }

  setup() {
    this.grid = this.parentElement.querySelector('#product-grid');
    if (!this.grid || !this.isConnected) return;

    this.items = Array.from(this.grid.children); // the <li> cards, already in the right order
    this.pageSize = Number(this.dataset.pageSize) || 20;
    this.totalPages = Math.max(1, Math.ceil(this.items.length / this.pageSize));
    this.template = this.querySelector('template'); // holds Dawn's caret icon, rendered by Liquid

    this.addEventListener('click', (event) => this.onClick(event));

    // Back / forward buttons: show whichever page the URL now names.
    this.onPopState = () => this.showPage(this.pageFromUrl());
    window.addEventListener('popstate', this.onPopState);

    const page = this.pageFromUrl();
    this.showPage(page);

    // ?pg=999 or ?pg=abc: we showed a valid page, so make the address bar say the same.
    const requested = new URLSearchParams(window.location.search).get(PAGE_PARAM);
    if (requested !== null && requested !== String(page)) {
      window.history.replaceState(window.history.state, '', this.urlForPage(page));
    }
  }

  // ---- reading and writing the URL ----

  // The query string without ?pg, i.e. just the filters and sort order.
  otherParams() {
    const params = new URLSearchParams(window.location.search);
    params.delete(PAGE_PARAM);
    return params;
  }

  // The page number in the URL, clamped to 1..totalPages. Page 1 when missing or not a number.
  pageFromUrl() {
    const requested = parseInt(new URLSearchParams(window.location.search).get(PAGE_PARAM), 10);
    if (Number.isNaN(requested)) return 1;
    return Math.min(Math.max(requested, 1), this.totalPages);
  }

  // A real URL for a page, so links work when opened in a new tab. Page 1 has no ?pg.
  urlForPage(page) {
    const params = this.otherParams();
    if (page > 1) params.set(PAGE_PARAM, page);
    const query = params.toString();
    return window.location.pathname + (query ? `?${query}` : '');
  }

  // ---- showing a page ----

  showPage(page) {
    this.page = page;
    const first = (page - 1) * this.pageSize;

    this.items.forEach((item, index) => {
      item.classList.toggle(HIDDEN_CLASS, index < first || index >= first + this.pageSize);
    });

    // The first 2 cards of the page are at the top of the screen, so load their images straight away.
    this.items.slice(first, first + 2).forEach((item) => {
      item.querySelectorAll('img[loading="lazy"]').forEach((image) => (image.loading = 'eager'));
    });

    this.renderLinks();
  }

  onClick(event) {
    const link = event.target.closest('a[data-page]');
    const opensElsewhere = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (!link || opensElsewhere) return; // let the browser handle "open in new tab"

    event.preventDefault();
    const page = Number(link.dataset.page);

    // facets.js reads `searchParams` from history entries. Keep it as the filters only, so it sees
    // "same filters as before" and leaves the grid alone.
    window.history.pushState({ searchParams: this.otherParams().toString() }, '', this.urlForPage(page));
    this.showPage(page);

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('ProductGridContainer').scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
    // The link we clicked was just redrawn, so put keyboard focus on the first card of the new page.
    this.items[(page - 1) * this.pageSize].querySelector('a')?.focus({ preventScroll: true });
  }

  // ---- drawing the page links (same markup and classes as snippets/pagination.liquid) ----

  renderLinks() {
    const wrapper = document.createElement('div');
    wrapper.className = 'pagination-wrapper';
    wrapper.dataset.page = this.page;

    if (this.totalPages > 1) {
      const nav = document.createElement('nav');
      nav.className = 'pagination';
      nav.setAttribute('role', 'navigation');
      nav.setAttribute('aria-label', this.dataset.label);

      const list = document.createElement('ul');
      list.className = 'pagination__list list-unstyled';
      list.setAttribute('role', 'list');

      if (this.page > 1) {
        list.append(this.arrowItem(this.page - 1, 'pagination__item--next', this.dataset.labelPrevious));
      }
      this.pageNumbers().forEach((part) => list.append(this.pageItem(part)));
      if (this.page < this.totalPages) {
        list.append(this.arrowItem(this.page + 1, 'pagination__item--prev', this.dataset.labelNext));
      }

      nav.append(list);
      wrapper.append(nav);
    }

    this.replaceChildren(this.template, wrapper);
  }

  // Which numbers to show: first, last, and the current page with one neighbour each side.
  // A gap of one page is filled with that page; a bigger gap becomes an ellipsis, e.g. 1 … 4 5 6 … 10.
  pageNumbers() {
    const wanted = [1, this.page - 1, this.page, this.page + 1, this.totalPages];
    const shown = [...new Set(wanted)].filter((n) => n >= 1 && n <= this.totalPages).sort((a, b) => a - b);

    const parts = [];
    shown.forEach((number, index) => {
      const gap = number - (shown[index - 1] ?? number);
      if (gap === 2) parts.push(number - 1);
      if (gap > 2) parts.push('…');
      parts.push(number);
    });
    return parts;
  }

  pageItem(part) {
    const item = document.createElement('li');

    if (part === '…') {
      item.innerHTML = '<span class="pagination__item">…</span>';
      return item;
    }

    const label = this.dataset.labelPage.replace('{number}', part);
    const link = document.createElement('a');
    link.className = 'pagination__item';
    link.textContent = part;
    link.setAttribute('aria-label', label);

    if (part === this.page) {
      link.className += ' pagination__item--current light';
      link.setAttribute('role', 'link');
      link.setAttribute('aria-disabled', 'true');
      link.setAttribute('aria-current', 'page');
    } else {
      link.className += ' link';
      link.href = this.urlForPage(part);
      link.dataset.page = part;
    }

    item.append(link);
    return item;
  }

  arrowItem(page, directionClass, label) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = this.urlForPage(page);
    link.dataset.page = page;
    link.className = `pagination__item ${directionClass} pagination__item-arrow link motion-reduce`;
    link.setAttribute('aria-label', label);
    link.innerHTML = `<span class="svg-wrapper">${this.template.innerHTML}</span>`;
    item.append(link);
    return item;
  }
}

customElements.define('color-priority-pagination', ColorPriorityPagination);
