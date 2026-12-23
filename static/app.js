(() => {
  const state = {
    author: "",
    category: "",
    browseAll: false,
    currentQuote: null,
    totalCount: 100,
    categories: [],
  };

  const els = {
    spotlightContext: document.getElementById("spotlight-context"),
    spotlightId: document.getElementById("spotlight-id"),
    spotlightText: document.getElementById("spotlight-text"),
    spotlightAuthor: document.getElementById("spotlight-author"),
    spotlightCategories: document.getElementById("spotlight-categories"),
    randomBtn: document.getElementById("random-btn"),
    copyBtn: document.getElementById("copy-btn"),
    authorInput: document.getElementById("author-input"),
    authorDatalist: document.getElementById("author-datalist"),
    browseAllBtn: document.getElementById("browse-all-btn"),
    clearFiltersBtn: document.getElementById("clear-filters-btn"),
    categoryPills: document.getElementById("category-pills"),
    resultsSection: document.getElementById("results-section"),
    resultsHeading: document.getElementById("results-heading"),
    resultsCount: document.getElementById("results-count"),
    resultsEmpty: document.getElementById("results-empty"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    resultsGrid: document.getElementById("results-grid"),
  };

  let debounceTimer = null;

  function hasActiveFilter() {
    return Boolean(state.author.trim() || state.category);
  }

  function describeActiveScope() {
    const parts = [];
    if (state.category) {
      parts.push(state.category);
    }
    if (state.author.trim()) {
      parts.push(`Author: "${state.author.trim()}"`);
    }
    return parts.length > 0 ? parts.join(" • ") : `All ${state.totalCount} Quotes`;
  }

  function createCategoryChip(categoryName) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tag-chip";
    chip.textContent = categoryName;
    chip.title = `Filter by ${categoryName}`;
    chip.addEventListener("click", () => {
      setCategoryFilter(categoryName);
    });
    return chip;
  }

  function renderSpotlight(quote) {
    state.currentQuote = quote;
    els.spotlightContext.textContent = hasActiveFilter()
      ? `Random Match • ${describeActiveScope()}`
      : `Featured Random Quote • All ${state.totalCount}`;

    if (!quote) {
      els.spotlightId.textContent = "";
      els.spotlightText.textContent = "No quotes match the active author and category filters.";
      els.spotlightAuthor.textContent = "";
      els.spotlightCategories.replaceChildren();
      els.copyBtn.disabled = true;
      return;
    }

    els.copyBtn.disabled = false;
    els.spotlightId.textContent = `#${quote.id} of ${state.totalCount}`;
    els.spotlightText.textContent = quote.text;
    els.spotlightAuthor.textContent = `— ${quote.author}`;
    els.spotlightCategories.replaceChildren(
      ...quote.categories.map((cat) => createCategoryChip(cat))
    );
  }

  function renderCategoryPills() {
    const pills = [];

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `pill${state.category === "" ? " active" : ""}`;
    allBtn.setAttribute("aria-pressed", String(state.category === ""));
    allBtn.textContent = "All";
    const allCount = document.createElement("span");
    allCount.className = "pill-count";
    allCount.textContent = `(${state.totalCount})`;
    allBtn.appendChild(allCount);
    allBtn.addEventListener("click", () => setCategoryFilter(""));
    pills.push(allBtn);

    for (const item of state.categories) {
      const isActive = state.category.toLowerCase() === item.name.toLowerCase();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pill${isActive ? " active" : ""}`;
      btn.setAttribute("aria-pressed", String(isActive));
      btn.textContent = item.name;

      const countSpan = document.createElement("span");
      countSpan.className = "pill-count";
      countSpan.textContent = `(${item.count})`;
      btn.appendChild(countSpan);

      btn.addEventListener("click", () => {
        setCategoryFilter(isActive ? "" : item.name);
      });
      pills.push(btn);
    }

    els.categoryPills.replaceChildren(...pills);
  }

  function renderResultsList(quotes) {
    const filtered = hasActiveFilter();
    if (!filtered && !state.browseAll) {
      els.resultsSection.hidden = true;
      els.resultsGrid.replaceChildren();
      return;
    }

    els.resultsSection.hidden = false;
    els.resultsHeading.textContent = filtered
      ? `Matching Quotes (${describeActiveScope()})`
      : `All ${state.totalCount} Quotes`;
    els.resultsCount.textContent = `${quotes.length} ${quotes.length === 1 ? "quote" : "quotes"}`;

    if (quotes.length === 0) {
      els.resultsEmpty.hidden = false;
      els.resultsGrid.replaceChildren();
      return;
    }

    els.resultsEmpty.hidden = true;
    const cards = quotes.map((quote) => {
      const article = document.createElement("article");
      article.className = "quote-card";

      const blockquote = document.createElement("blockquote");
      blockquote.textContent = `“${quote.text}”`;

      const footer = document.createElement("div");
      footer.className = "quote-card-footer";

      const authorBtn = document.createElement("button");
      authorBtn.type = "button";
      authorBtn.className = "author-link";
      authorBtn.textContent = `— ${quote.author}`;
      authorBtn.title = `Filter quotes by ${quote.author}`;
      authorBtn.addEventListener("click", () => {
        setAuthorFilter(quote.author);
      });

      const tags = document.createElement("div");
      tags.className = "tag-list";
      for (const cat of quote.categories) {
        tags.appendChild(createCategoryChip(cat));
      }

      footer.append(authorBtn, tags);
      article.append(blockquote, footer);
      return article;
    });

    els.resultsGrid.replaceChildren(...cards);
  }

  function syncControlsUI() {
    const filtered = hasActiveFilter();
    els.clearFiltersBtn.hidden = !filtered;
    els.randomBtn.textContent = filtered ? "Random Matching Quote" : "New Random Quote";
    els.browseAllBtn.classList.toggle("active", state.browseAll && !filtered);
    els.browseAllBtn.textContent = state.browseAll && !filtered ? "Hide Full List" : `Browse All ${state.totalCount}`;
    renderCategoryPills();
  }

  async function fetchRandomQuote() {
    const params = new URLSearchParams();
    if (state.author.trim()) {
      params.set("author", state.author.trim());
    }
    if (state.category) {
      params.set("category", state.category);
    }
    if (state.currentQuote && state.currentQuote.id) {
      params.set("exclude_id", String(state.currentQuote.id));
    }

    const response = await fetch(`/api/quotes/random?${params.toString()}`);
    if (response.status === 404) {
      renderSpotlight(null);
      return;
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch random quote (${response.status})`);
    }
    const quote = await response.json();
    renderSpotlight(quote);
  }

  async function refreshFilteredQuotes({ updateSpotlightIfNeeded = true } = {}) {
    syncControlsUI();

    if (!hasActiveFilter() && !state.browseAll) {
      renderResultsList([]);
      if (state.currentQuote) {
        renderSpotlight(state.currentQuote);
      } else {
        await fetchRandomQuote();
      }
      return;
    }

    const params = new URLSearchParams();
    if (state.author.trim()) {
      params.set("author", state.author.trim());
    }
    if (state.category) {
      params.set("category", state.category);
    }

    const response = await fetch(`/api/quotes?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch quotes (${response.status})`);
    }
    const data = await response.json();
    renderResultsList(data.quotes);

    if (updateSpotlightIfNeeded) {
      if (data.quotes.length === 0) {
        renderSpotlight(null);
      } else {
        const stillMatches =
          state.currentQuote &&
          data.quotes.some((q) => q.id === state.currentQuote.id);
        if (!stillMatches) {
          const randomMatch = data.quotes[Math.floor(Math.random() * data.quotes.length)];
          renderSpotlight(randomMatch);
        } else {
          renderSpotlight(state.currentQuote);
        }
      }
    }
  }

  function setCategoryFilter(categoryName) {
    state.category = categoryName;
    refreshFilteredQuotes();
  }

  function setAuthorFilter(authorName) {
    state.author = authorName;
    els.authorInput.value = authorName;
    refreshFilteredQuotes();
  }

  function resetAllFilters() {
    state.author = "";
    state.category = "";
    els.authorInput.value = "";
    refreshFilteredQuotes();
  }

  async function init() {
    const [metaRes, randomRes] = await Promise.all([
      fetch("/api/meta"),
      fetch("/api/quotes/random"),
    ]);

    if (metaRes.ok) {
      const meta = await metaRes.json();
      state.totalCount = meta.total;
      state.categories = meta.categories;

      const options = meta.authors.map((author) => {
        const opt = document.createElement("option");
        opt.value = author;
        return opt;
      });
      els.authorDatalist.replaceChildren(...options);
    }

    syncControlsUI();

    if (randomRes.ok) {
      const quote = await randomRes.json();
      renderSpotlight(quote);
    }

    els.randomBtn.addEventListener("click", () => {
      fetchRandomQuote();
    });

    els.copyBtn.addEventListener("click", async () => {
      if (!state.currentQuote) {
        return;
      }
      const formatted = `"${state.currentQuote.text}" — ${state.currentQuote.author}`;
      try {
        await navigator.clipboard.writeText(formatted);
        els.copyBtn.textContent = "Copied!";
        setTimeout(() => {
          els.copyBtn.textContent = "Copy Quote";
        }, 1500);
      } catch {
        els.copyBtn.textContent = "Copy Unavailable";
      }
    });

    els.spotlightAuthor.addEventListener("click", () => {
      if (state.currentQuote) {
        setAuthorFilter(state.currentQuote.author);
      }
    });

    els.authorInput.addEventListener("input", (event) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        state.author = event.target.value;
        refreshFilteredQuotes();
      }, 180);
    });

    els.browseAllBtn.addEventListener("click", () => {
      if (hasActiveFilter()) {
        state.author = "";
        state.category = "";
        els.authorInput.value = "";
        state.browseAll = true;
      } else {
        state.browseAll = !state.browseAll;
      }
      refreshFilteredQuotes({ updateSpotlightIfNeeded: false });
    });

    els.clearFiltersBtn.addEventListener("click", resetAllFilters);
    els.emptyResetBtn.addEventListener("click", resetAllFilters);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
