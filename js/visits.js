/* Anonymous roster and profile view counters. */
(function () {
  "use strict";

  const panel = document.querySelector("[data-visit-stats]");
  if (!panel) return;

  const type = panel.getAttribute("data-visit-stats");
  let page = type;
  if (type === "profile") {
    const id = (new URLSearchParams(window.location.search).get("id") || "").toLowerCase();
    if (
      !/^[a-z0-9-]{1,32}$/.test(id) ||
      typeof MEMBERS === "undefined" ||
      !MEMBERS.some(function (member) { return member.id === id; })
    ) {
      panel.hidden = true;
      return;
    }
    page = "profile:" + id;
  } else if (type !== "roster") {
    panel.hidden = true;
    return;
  }

  function formatCount(value) {
    const count = String(value);
    if (!/^\d+$/.test(count)) throw new Error("Invalid visit count");
    return new Intl.NumberFormat().format(BigInt(count));
  }

  fetch("/api/visits", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page: page })
  })
    .then(function (response) {
      return response.text().then(function (text) {
        let body;
        try {
          body = text ? JSON.parse(text) : {};
        } catch (err) {
          throw new Error("Visit API returned an invalid response");
        }
        if (!response.ok) throw new Error(body.error || "HTTP " + response.status);
        return body;
      });
    })
    .then(function (result) {
      const visits = formatCount(result.visits);
      panel.querySelector("[data-visit-views]").textContent = visits;
      panel.querySelector("[data-visit-status]").textContent =
        visits + (type === "roster" ? " roster visits" : " profile visits");
    })
    .catch(function (err) {
      console.error("Could not update visit stats.", err);
      panel.querySelector("[data-visit-status]").textContent = "Visit count unavailable";
    });
})();
