const API_KEY = "4e57fae3";
const API_URL = "https://www.omdbapi.com/";

const MovieDetails = document.querySelector("#Movie-Details");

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

const params = new URLSearchParams(location.search);
const imdbID = (params.get("id") || "").trim();

if (imdbID) {
  SearchMovie(imdbID);
} else {
  showError("Koi movie select nahi hui. Pehle search page se ek movie chuno.");
}

/* ---------------- Helpers ---------------- */

// OMDb jahan data nahi hota wahan "N/A" bhejta hai -> use khaali maan lo
function val(x) {
  return x && x !== "N/A" ? String(x) : "";
}

// API ka text HTML mein daalne se pehle safe bana do
function esc(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function field(label, value) {
  value = val(value);
  if (!value) return "";
  return `
    <section class="field">
      <p class="label">${label}</p>
      <p class="value">${esc(value)}</p>
    </section>`;
}

function showError(message) {
  MovieDetails.innerHTML = `
    <div class="detail-state">
      <div class="big">😕</div>
      <p>${esc(message)}</p>
      <a class="btn-imdb" href="index.html">Back to search</a>
    </div>`;
}

/* ---------------- Fetch ---------------- */

async function SearchMovie(imdbID) {
  MovieDetails.innerHTML = `<div class="loader"></div>`;

  try {
    const url = new URL(API_URL);
    url.searchParams.set("apikey", API_KEY);
    url.searchParams.set("i", imdbID);
    url.searchParams.set("plot", "full");

    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    if (data.Response === "True") {
      displayMovie(data);
    } else {
      showError(data.Error || "Movie ki details nahi mil paayi.");
    }
  } catch (err) {
    console.error(err);
    showError("Internet ya server mein problem hai. Connection check karke dobara try karo.");
  }
}

/* ---------------- Render ---------------- */

function displayMovie(data) {
  document.title = `${data.Title} (${data.Year}) - Movie Hub`;

  // Meta pills: release, rated, runtime + har genre alag pill
  const pills = [
    val(data.Released),
    val(data.Rated),
    val(data.Runtime),
    ...val(data.Genre).split(",").map((g) => g.trim()).filter(Boolean),
  ]
    .map((text, i) => `<span class="pill c${(i % 5) + 1}">${esc(text)}</span>`)
    .join("");

  // Ratings: IMDb, Rotten Tomatoes, Metacritic
  const sourceNames = {
    "Internet Movie Database": "IMDb",
    "Rotten Tomatoes": "Rotten Tomatoes",
    Metacritic: "Metacritic",
  };

  let ratings = Array.isArray(data.Ratings) ? data.Ratings : [];
  if (!ratings.length && val(data.imdbRating)) {
    ratings = [{ Source: "Internet Movie Database", Value: `${data.imdbRating}/10` }];
  }

  const scores = ratings
    .map(
      (r, i) => `
      <div class="score s${(i % 3) + 1}">
        <strong>${esc(r.Value)}</strong>
        <span>${esc(sourceNames[r.Source] || r.Source)}</span>
      </div>`
    )
    .join("");

  const votes = val(data.imdbVotes);

  const people = field("Director", data.Director) + field("Writer", data.Writer);
  const extras =
    field("Awards", data.Awards) +
    field("Box office", data.BoxOffice) +
    field("Type", data.Type);
  const where = field("Language", data.Language) + field("Country", data.Country);

  MovieDetails.innerHTML = `
    <div class="poster">
      <img alt="${esc(data.Title)}">
    </div>

    <div class="info">
      <h2>${esc(data.Title)} <small>${esc(val(data.Year))}</small></h2>

      <div class="meta">${pills}</div>

      ${
        scores
          ? `<div class="scores">${scores}${
              votes ? `<p class="votes">${esc(votes)} IMDb votes</p>` : ""
            }</div>`
          : ""
      }

      ${
        val(data.Plot)
          ? `<div class="block plot">
               <p class="label">Plot Overview</p>
               <p class="value">${esc(data.Plot)}</p>
             </div>`
          : ""
      }

      ${people ? `<div class="block people">${people}</div>` : ""}

      ${
        val(data.Actors)
          ? `<div class="block cast">
               <p class="label">Actors</p>
               <div class="actors">${val(data.Actors)
                 .split(",")
                 .map((a) => `<span class="actor">${esc(a.trim())}</span>`)
                 .join("")}</div>
             </div>`
          : ""
      }

      ${where ? `<div class="block where">${where}</div>` : ""}
      ${extras ? `<div class="block extra">${extras}</div>` : ""}

      <div class="actions">
        <a class="btn-imdb" href="https://www.imdb.com/title/${encodeURIComponent(
          data.imdbID
        )}" target="_blank" rel="noopener noreferrer">View on IMDB</a>
        <a class="btn-ghost" href="index.html">Back to search</a>
      </div>
    </div>
  `;

  // Poster: N/A ho ya load na ho to placeholder
  const img = MovieDetails.querySelector(".poster img");
  img.addEventListener("error", () => {
    img.src = PLACEHOLDER;
  }, { once: true });
  img.src = val(data.Poster) || PLACEHOLDER;
}