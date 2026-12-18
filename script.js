const API_KEY = "4e57fae3";
const API_URL = "https://www.omdbapi.com/";

const MovieForm = document.querySelector("#MovieForm");
const MovieInput = document.querySelector("#MovieInput");
const MovieHub = document.querySelector("#MovieHub");
const TypeFilter = document.querySelector("#TypeFilter");
const LoadMore = document.querySelector("#LoadMore");
const ResultsTitle = document.querySelector("#ResultsTitle");

const STORAGE_KEY = "movieHubLastSearch";

// Poster na ho to ye colourful placeholder dikhega
const PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#2a1650"/><stop offset="1" stop-color="#ff2e93"/>
      </linearGradient></defs>
      <rect width="300" height="450" fill="url(#g)"/>
      <text x="150" y="230" font-size="90" text-anchor="middle">🎬</text>
      <text x="150" y="290" font-size="22" fill="#fff" text-anchor="middle" font-family="sans-serif">No poster</text>
    </svg>`
  );

let current = { query: "", type: "", page: 1, totalPages: 0 };
let requestId = 0; // purani slow request naye results ko overwrite na kare
let shown = new Set(); // duplicate cards rokne ke liye

/* ---------------- Search ---------------- */

MovieForm.addEventListener("submit", (e) => {
  e.preventDefault();

  let query = MovieInput.value.trim();
  if (!query) {
    MovieInput.parentElement.classList.remove("shake");
    void MovieInput.parentElement.offsetWidth; // animation restart
    MovieInput.parentElement.classList.add("shake");
    MovieInput.focus();
    return;
  }
  SearchMovies(query);
});

// Filter badalte hi usi query ko dobara search karo
TypeFilter.addEventListener("change", () => {
  const query = MovieInput.value.trim() || current.query;
  if (query) SearchMovies(query);
});

LoadMore.addEventListener("click", () => {
  if (current.query) SearchMovies(current.query, true);
});

async function SearchMovies(MovieName, append = false) {
  const id = ++requestId;

  if (append) {
    current.page += 1;
    LoadMore.disabled = true;
    LoadMore.textContent = "Loading...";
  } else {
    current = { query: MovieName, type: TypeFilter.value, page: 1, totalPages: 0 };
    shown = new Set();
    MovieHub.innerHTML = `<div class="loader"></div>`;
    LoadMore.hidden = true;
    ResultsTitle.textContent = "Searching...";
  }

  try {
    const data = await fetchJSON({
      s: current.query,
      page: current.page,
      type: current.type,
    });
    if (id !== requestId) return; // koi naya search aa chuka hai

    if (data.Response === "True") {
      current.totalPages = Math.ceil(Number(data.totalResults) / 10);
      displayMovie(data.Search, append);
      ResultsTitle.textContent = `Results for “${current.query}” (${data.totalResults})`;
      saveLastSearch();
    } else if (append) {
      current.page -= 1;
    } else {
      showMessage(friendlyError(data.Error, current.query));
      ResultsTitle.textContent = "Search results";
    }
  } catch (err) {
    if (id !== requestId) return;
    console.error(err);
    if (append) {
      current.page -= 1;
    } else {
      showMessage("Internet ya server mein problem hai. Connection check karke dobara try karo.");
      ResultsTitle.textContent = "Search results";
    }
  }

  updateLoadMore();
}

async function fetchJSON(params) {
  const url = new URL(API_URL);
  url.searchParams.set("apikey", API_KEY);
  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function friendlyError(error, query) {
  if (error === "Movie not found!") {
    return `“${query}” naam ki koi movie nahi mili. Spelling check karo ya dusra naam try karo.`;
  }
  if (error === "Too many results.") {
    return "Bahut zyada results aa rahe hain. Thoda aur specific naam likho.";
  }
  return error || "Kuch gadbad ho gayi. Dobara try karo.";
}

function showMessage(text) {
  MovieHub.innerHTML = "";
  const p = document.createElement("p");
  p.textContent = text;
  MovieHub.append(p);
}

function updateLoadMore() {
  const more = current.page < current.totalPages;
  LoadMore.hidden = !more;
  LoadMore.disabled = false;
  LoadMore.textContent = "Load more movies";
}

/* ---------------- Cards ---------------- */

function displayMovie(Movies, append = false) {
  if (!append) MovieHub.innerHTML = "";

  Movies.forEach((Movie) => {
    if (shown.has(Movie.imdbID)) return;
    shown.add(Movie.imdbID);

    const div = document.createElement("div");
    div.dataset.imdbID = Movie.imdbID;
    div.setAttribute("class", "Movie-Card");
    div.tabIndex = 0; // keyboard se bhi khul sake
    div.setAttribute("role", "link");
    div.setAttribute("aria-label", `${Movie.Title} (${Movie.Year}) ki details dekho`);

    const posterWrap = document.createElement("div");
    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = Movie.Title;
    img.src = Movie.Poster && Movie.Poster !== "N/A" ? Movie.Poster : PLACEHOLDER;
    img.addEventListener("error", () => {
      img.src = PLACEHOLDER;
    }, { once: true });
    posterWrap.append(img);

    const info = document.createElement("div");
    const title = document.createElement("p");
    title.textContent = Movie.Title;
    const year = document.createElement("p");
    year.textContent = Movie.Year;
    info.append(title, year);

    div.append(posterWrap, info);
    MovieHub.append(div);
  });
}

/* ---------------- Clicks ---------------- */

MovieHub.addEventListener("click", (e) => {
  // Suggestion chip click
  const chip = e.target.closest(".chip");
  if (chip) {
    MovieInput.value = chip.textContent.trim();
    SearchMovies(MovieInput.value);
    return;
  }

  openCard(e.target.closest(".Movie-Card"));
});

MovieHub.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const card = e.target.closest(".Movie-Card");
  if (!card) return;
  e.preventDefault();
  openCard(card);
});

function openCard(MovieCard) {
  if (!MovieCard) return; // gap par click karne se error nahi aayega
  location.href = `Movie-Details.html?id=${encodeURIComponent(MovieCard.dataset.imdbID)}`;
}

/* ---------------- Last search yaad rakho ---------------- */
// Details page se back aane par results wapas dikh jayenge

function saveLastSearch() {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ query: current.query, type: current.type })
    );
  } catch (err) {
    /* storage band ho to koi dikkat nahi */
  }
}

(function restoreLastSearch() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (saved && saved.query) {
      MovieInput.value = saved.query;
      TypeFilter.value = saved.type || "";
      SearchMovies(saved.query);
    }
  } catch (err) {
    /* ignore */
  }
})();