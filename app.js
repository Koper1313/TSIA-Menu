let menuData = null;

// Pobranie danych z localStorage
function getCurrentUser() {
  return localStorage.getItem('menu_user');
}

function getUserVote() {
  return localStorage.getItem('menu_user_vote');
}

// Przełączanie widoków (SPA)
function showView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  const targetView = document.getElementById(`view-${viewName}`);
  const targetNav = document.querySelector(`.nav-btn[data-view="${viewName}"]`);

  if (targetView) targetView.classList.add('active');
  if (targetNav) targetNav.classList.add('active');

  if (viewName === 'vote' && menuData) {
    renderVoting();
  }
}

// Aktualizacja przycisku logowania w nawigacji
function updateAuthButton() {
  const authBtn = document.getElementById('navAuthBtn');
  const user = getCurrentUser();
  if (user) {
    authBtn.textContent = `Wyloguj (${user.split('@')[0]})`;
    authBtn.dataset.view = 'logout';
  } else {
    authBtn.textContent = 'Zaloguj się';
    authBtn.dataset.view = 'login';
  }
}

// Ładowanie danych z pliku menu.json przez fetch
async function loadMenuData() {
  try {
    const response = await fetch('menu.json');
    if (!response.ok) throw new Error('Nie udało się pobrać pliku menu.json');
    menuData = await response.json();

    renderHome();
    renderWeek();
    renderVoting();
  } catch (error) {
    document.getElementById('today-subtitle').textContent =
      'Błąd ładowania danych. Uruchom projekt przez serwer (np. Live Server w VS Code).';
    console.error(error);
  }
}

// Renderowanie Strony Głównej (Makieta 3)
function renderHome() {
  const d = menuData.dzisiaj;
  document.getElementById('today-subtitle').textContent = `${d.data}. Wydawanie od ${d.godziny}.`;
  document.getElementById('today-menu-card').innerHTML = `
    <h3>${d.zupa}</h3>
    <p><strong>Drugie danie:</strong> ${d.drugie}</p>
    <p><strong>Deser:</strong> ${d.deser}</p>
    <p class="small-text">Alergeny: ${d.alergeny}</p>
    <p class="small-text">Wartość: ${d.kcal}</p>
  `;
}

// Renderowanie Menu Tygodnia (Makieta 1)
function renderWeek() {
  const container = document.getElementById('week-grid');
  container.innerHTML = '';

  menuData.tydzien.forEach(day => {
    const card = document.createElement('div');
    card.className = 'day-card';
    card.innerHTML = `
      <div>
        <h3>${day.dzien}</h3>
        <p>${day.zupa}</p>
        <p>${day.drugie}</p>
        <p>${day.deser}</p>
      </div>
      <button class="btn btn-primary" data-vote-day="${day.id}">Zagłosuj</button>
    `;
    container.appendChild(card);
  });

  // Obsługa kliknięć przycisków w kartach tygodnia
  container.querySelectorAll('button[data-vote-day]').forEach(btn => {
    btn.addEventListener('click', () => {
      showView('vote');
    });
  });
}

// Renderowanie Głosowania (Makieta 2 + schemat decyzyjny)
function renderVoting() {
  const voteData = menuData.glosowanie;
  const user = getCurrentUser();
  const userVote = getUserVote();

  document.getElementById('vote-title').textContent = `Głosowanie: ${voteData.dzienOpis}`;
  document.getElementById('vote-subtitle').textContent =
    `Wybierz jedną propozycję. Głosowanie trwa do ${voteData.koniec}.`;

  const banner = document.getElementById('vote-status-banner');
  if (!user) {
    banner.textContent = 'Nie jesteś zalogowany/a. Kliknięcie „Głosuj” przeniesie Cię do logowania.';
    banner.classList.remove('hidden');
  } else if (userVote) {
    banner.textContent = 'Oddałeś/aś już głos. Możesz go w każdej chwili zmienić.';
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  const grid = document.getElementById('vote-grid');
  grid.innerHTML = '';

  // Obliczanie sumy głosów
  let totalVotes = 0;
  const voteCounts = voteData.propozycje.map(p => {
    const count = p.glosyStartowe + (userVote === p.id ? 1 : 0);
    totalVotes += count;
    return { id: p.id, nazwa: p.nazwa, count };
  });

  voteData.propozycje.forEach(prop => {
    const isSelected = userVote === prop.id;
    const card = document.createElement('div');
    card.className = `vote-card ${isSelected ? 'selected' : ''}`;
    card.innerHTML = `
      <div>
        <h3>${prop.nazwa}</h3>
        <p>Alergeny: ${prop.alergeny}</p>
        <p>${prop.kcal}</p>
        ${isSelected ? '<p style="margin-top:8px; font-weight:600; color:#1d4ed8;">Twój wybór</p>' : ''}
      </div>
      <button class="btn ${isSelected ? 'btn-success' : 'btn-primary'}" data-prop-id="${prop.id}">
        ${isSelected ? 'Zagłosowano' : 'Głosuj'}
      </button>
    `;
    grid.appendChild(card);
  });

  // Obsługa kliknięcia "Głosuj" zgodnie ze schematem (Zalogowany? -> Już głosował? -> Zapis/Zmiana)
  grid.querySelectorAll('button[data-prop-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!getCurrentUser()) {
        showView('login');
        return;
      }
      const chosenId = btn.dataset.propId;
      localStorage.setItem('menu_user_vote', chosenId);
      renderVoting();
    });
  });

  // Wyniki procentowe
  const resultsEl = document.getElementById('vote-results');
  const resultsText = voteCounts
    .map(r => {
      const percent = totalVotes > 0 ? Math.round((r.count / totalVotes) * 100) : 0;
      return `<strong>${r.nazwa}:</strong> ${percent}% (${r.count} głosów)`;
    })
    .join(' | ');
  resultsEl.innerHTML = `Wyniki na żywo: ${resultsText}`;
}

// Obsługa formularza logowania z walidacją (Makieta 4)
function setupLoginForm() {
  const form = document.getElementById('loginForm');
  form.addEventListener('submit', e => {
    e.preventDefault();

    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');

    emailError.textContent = '';
    passwordError.textContent = '';

    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    let isValid = true;

    if (email.length < 3) {
      emailError.textContent = 'Wpisz poprawny login lub szkolny e-mail (min. 3 znaki).';
      isValid = false;
    }

    if (password.length < 4) {
      passwordError.textContent = 'Hasło musi mieć minimum 4 znaki.';
      isValid = false;
    }

    if (!isValid) return;

    // Zapis użytkownika w localStorage i powrót do głosowania
    localStorage.setItem('menu_user', email);
    updateAuthButton();
    form.reset();
    showView('vote');
  });
}

// Inicjalizacja aplikacji
document.addEventListener('DOMContentLoaded', () => {
  updateAuthButton();
  loadMenuData();
  setupLoginForm();

  // Logo wraca na stronę główną
  document.getElementById('logoBtn').addEventListener('click', () => showView('home'));

  // Nawigacja górna
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view === 'logout') {
        localStorage.removeItem('menu_user');
        updateAuthButton();
        showView('home');
      } else {
        showView(btn.dataset.view);
      }
    });
  });

  // Przyciski na stronie głównej
  document.querySelectorAll('[data-go]').forEach(btn => {
    btn.addEventListener('click', () => showView(btn.dataset.go));
  });
});