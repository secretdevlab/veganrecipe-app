(function () {
  const input = document.querySelector("#q");
  const cards = Array.from(document.querySelectorAll("[data-recipe]"));
  const count = document.querySelector("#result-count");
  const empty = document.querySelector("#empty");
  if (!input || cards.length === 0) return;

  const params = new URLSearchParams(window.location.search);
  const initial = params.get("q");
  if (initial) input.value = initial;

  function apply() {
    const query = input.value.trim().toLowerCase();
    let shown = 0;
    for (const card of cards) {
      const haystack = card.getAttribute("data-search") || "";
      const match = query === "" || haystack.includes(query);
      card.hidden = !match;
      if (match) shown += 1;
    }
    if (count) {
      count.textContent = shown === 1 ? "1 recipe" : `${shown} recipes`;
    }
    if (empty) empty.hidden = shown !== 0;
  }

  input.addEventListener("input", apply);
  if (input.form) {
    input.form.addEventListener("submit", (event) => {
      event.preventDefault();
      apply();
    });
  }
  apply();
})();
