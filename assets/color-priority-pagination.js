/**
 * <color-priority-pagination>
 *
 * The section prints every product (red first) and hides everything after the first 20.
 * This element shows the right 20 for the page in the URL (?pg=3) and draws the page links.
 *
 * We use ?pg instead of ?page because ?page belongs to Shopify's own paginate tag.
 */
class ColorPriorityPagination extends HTMLElement {
  connectedCallback() {
    // When a filter changes, Dawn swaps the grid first and updates the URL right after,
    // so wait one tick before reading the URL.
    queueMicrotask(() => {
      this.cards = Array.from(this.parentElement.querySelectorAll('#product-grid > li'));
      this.pageSize = Number(this.dataset.pageSize);
      this.totalPages = Math.ceil(this.cards.length / this.pageSize);

      this.addEventListener('click', (event) => this.onClick(event));

      // Browser Back / Forward buttons.
      this.onPopState = () => this.showPage(this.pageFromUrl());
      window.addEventListener('popstate', this.onPopState);

      this.showPage(this.pageFromUrl());
    });
  }

  disconnectedCallback() {
    window.removeEventListener('popstate', this.onPopState);
  }

  // Read ?pg from the URL and keep it between 1 and the last page.
  pageFromUrl() {
    const page = parseInt(new URLSearchParams(window.location.search).get('pg'), 10) || 1;
    return Math.min(Math.max(page, 1), this.totalPages);
  }

  // Build the link for a page, keeping any filter / sort parameters.
  urlForPage(page) {
    const url = new URL(window.location.href);
    if (page > 1) url.searchParams.set('pg', page);
    else url.searchParams.delete('pg');
    return url.pathname + url.search;
  }

  // Show the cards of this page, hide the rest, redraw the page links.
  showPage(page) {
    const start = (page - 1) * this.pageSize;

    this.cards.forEach((card, index) => {
      card.classList.toggle('color-priority-hidden', index < start || index >= start + this.pageSize);
    });

    this.renderLinks(page);
  }

  onClick(event) {
    const link = event.target.closest('a[data-page]');
    if (!link) return;
    event.preventDefault();

    const page = Number(link.dataset.page);
    const filters = new URLSearchParams(window.location.search);
    filters.delete('pg');

    // Dawn's filter script reads `searchParams` from history. Passing the current filters
    // tells it nothing changed, so it leaves the grid alone.
    window.history.pushState({ searchParams: filters.toString() }, '', this.urlForPage(page));
    this.showPage(page);
    Array.from(this.cards[(page - 1) * this.pageSize].querySelectorAll('a')).find((a) => a.offsetWidth)?.focus({ preventScroll: true }); // first visible link
    document.getElementById('ProductGridContainer').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // Draw the page links with Dawn's own pagination classes, so they look like the theme.
  // Shows the first and last page and the current page with one on each side. A gap becomes "…",
  // for example: 1 … 4 5 6 … 10
  renderLinks(current) {
    const last = this.totalPages;
    if (last < 2) {
      this.innerHTML = '';
      return;
    }

    const link = (page, text, label) =>
      `<li><a href="${this.urlForPage(page)}" data-page="${page}" class="pagination__item link" aria-label="${label}">${text}</a></li>`;

    const items = [];
    if (current > 1) items.push(link(current - 1, '‹', 'Previous page'));

    for (let n = 1; n <= last; n++) {
      const distance = Math.abs(n - current);
      if (n === current) {
        items.push(`<li><span class="pagination__item pagination__item--current" aria-current="page">${n}</span></li>`);
      } else if (n === 1 || n === last || distance === 1) {
        items.push(link(n, n, `Page ${n}`));
      } else if (distance === 2) {
        items.push('<li><span class="pagination__item">…</span></li>'); // one "…" per gap
      }
    }

    if (current < last) items.push(link(current + 1, '›', 'Next page'));

    this.innerHTML = `
      <div class="pagination-wrapper">
        <nav class="pagination" role="navigation" aria-label="Pagination">
          <ul class="pagination__list list-unstyled" role="list">${items.join('')}</ul>
        </nav>
      </div>`;
  }
}

customElements.define('color-priority-pagination', ColorPriorityPagination);
