let searchBtn = document.getElementById("searchBtn");
let searchInput = document.getElementById("searchInput");
let countryInfo = document.getElementById("countryInfo");
let statusEl = document.getElementById("status");
let tempChartCanvas = document.getElementById("tempChart");

let allCountries = [];
let chart = null;

statusEl.textContent = "Loading country list...";

fetch("https://restcountries.com/v3.1/all?fields=name,capital,region,flags,languages,currencies,latlng,population")
  .then(response => response.json())
  .then(data => {
    allCountries = data;
    statusEl.textContent = "Type a country, capital, language, currency or region.";
  })
  .catch(() => {
    statusEl.textContent = "Could not load country data.";
  });

searchBtn.addEventListener("click", search);
searchInput.addEventListener("keydown", e => {
  if (e.key === "Enter") search();
});

function search() {
  let search = searchInput.value.trim().toLowerCase();

  if (search === "") {
    statusEl.textContent = "Please enter a country, capital, language, currency or region.";
    return;
  }

  statusEl.textContent = "Searching...";

  let match = null;

  for (let i = 0; i < allCountries.length; i++) {
    let c = allCountries[i];

    let name = c.name && c.name.common ? c.name.common.toLowerCase() : "";
    let capital = (c.capital && c.capital[0]) ? c.capital[0].toLowerCase() : "";

    let languages = "";
    if (c.languages) {
      for (let key in c.languages) languages += c.languages[key].toLowerCase() + " ";
    }

    let currs = "";
    if (c.currencies) {
      for (let key in c.currencies) currs += key.toLowerCase() + " ";
    }

    let region = c.region ? c.region.toLowerCase() : "";

    if (
      name === search ||
      name.includes(search) ||
      capital.includes(search) ||
      languages.includes(search) ||
      currs.includes(search) ||
      region === search
    ) {
      match = c;
      break;
    }
  }

  if (!match) {
    statusEl.textContent = "No match found, please check your spelling.";
    countryInfo.innerHTML = `<p class="error">No match for '${search}'</p>`;
    if (chart) chart.destroy();
    document.getElementById("relatedList").innerHTML = "<p>No extra information found.</p>";
    return;
  }

  statusEl.textContent = "Country found.";

  let langList = "N/A";
  if (match.languages) {
    let temp = [];
    for (let i in match.languages) temp.push(match.languages[i]);
    langList = temp.join(", ");
  }

  let curList = "N/A";
  if (match.currencies) {
    let temp = [];
    for (let i in match.currencies) temp.push(i);
    curList = temp.join(", ");
  }

  let capital = match.capital ? match.capital[0] : "N/A";

  countryInfo.innerHTML = `
    <h2>${match.name.common}</h2>
    <img src="${match.flags.svg}">
    <p><strong>Capital:</strong> ${capital}</p>
    <p><strong>Region:</strong> ${match.region}</p>
    <p><strong>Population:</strong> ${match.population.toLocaleString()}</p>
    <p><strong>Languages:</strong> ${langList}</p>
    <p><strong>Currencies:</strong> ${curList}</p>
  `;

  updateRelated(match, search);

  if (!match.latlng || match.latlng.length < 2) {
    statusEl.textContent = "No coordinates for weather.";
    return;
  }

  let lat = match.latlng[0];
  let lon = match.latlng[1];

  let url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_min,temperature_2m_max&timezone=auto`;

  fetch(url)
    .then(response => response.json())
    .then(data => {
      if (!data.daily) {
        statusEl.textContent = "Failed to get weather info.";
        return;
      }

      let labels = data.daily.time;
      let mins = data.daily.temperature_2m_min;
      let maxs = data.daily.temperature_2m_max;

      if (chart) chart.destroy();

      chart = new Chart(tempChartCanvas.getContext("2d"), {
        type: "line",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Min Temp (°C)",
              data: mins,
              borderColor: "blue",
              borderWidth: 2,
              fill: false
            },
            {
              label: "Max Temp (°C)",
              data: maxs,
              borderColor: "red",
              borderWidth: 2,
              fill: false
            }
          ]
        },
        options: {
          responsive: true
        }
      });

      statusEl.textContent = "Country info loaded.";
    })
    .catch(() => {
      statusEl.textContent = "Failed to get weather.";
    });
}

function updateRelated(match, search) {
  let listBox = document.getElementById("relatedList");

  let type = "";

  let region = match.region ? match.region.toLowerCase() : "";
  if (region === search) type = "region";

  let languages = "";
  if (match.languages) {
    for (let i in match.languages) languages += match.languages[i].toLowerCase() + " ";
  }

  if (match.languages) {
    for (let i in match.languages) {
      if (match.languages[i].toLowerCase() === search) {
        type = "language";
      }
    }
  }

  let currs = "";
  if (match.currencies) {
    for (let i in match.currencies) currs += i.toLowerCase() + " ";
  }
  if (currs.includes(search)) type = "currency";

  if (type === "") {
    listBox.innerHTML = "<p>No extra information found.</p>";
    return;
  }

  let list = [];

  for (let i = 0; i < allCountries.length; i++) {
    let c = allCountries[i];
    if (c === match) continue;

    if (type === "currency" && c.currencies) {
      for (let i in c.currencies) {
        if (match.currencies && match.currencies[i]) list.push(c.name.common);
      }
    }

    if (type === "language" && c.languages) {
      for (let i in c.languages) {
        if (c.languages[i].toLowerCase() === search) {
          list.push(c.name.common);
        }
      }
    }

    if (type === "region" && c.region === match.region) {
      list.push(c.name.common);
    }
  }

  if (list.length === 0) {
    listBox.innerHTML = "<p>No extra information found.</p>";
    return;
  }

  let heading = "";
  if (type === "currency") heading = "Other countries with this currency:";
  if (type === "language") heading = "Other countries speaking this language:";
  if (type === "region") heading = "Other countries in this region:";

  let html = `
  <div class="related-heading">${heading}</div>
  <div class="related-columns">`;

  for (let i = 0; i < list.length; i++) {
    html += `<p>${list[i]}</p>`;
  }

  html += "</div>";

  listBox.innerHTML = html;
}
