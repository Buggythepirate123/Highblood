/* ============================================================================
   FAMILY SITE — roster page
   Renders SITE + MEMBERS from js/data.js into the tile grid.
   ========================================================================== */

(function () {
  "use strict";

  const F = window.FamilySite;
  const esc = F.escapeHtml;

  const leadersGrid = document.getElementById("leadersGrid");
  const membersGrid = document.getElementById("membersGrid");
  const searchInput = document.getElementById("rosterSearch");
  const filterButtons = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));

  let activeFilter = "all";
  let query = "";

  const leaders = MEMBERS.filter(function (m) { return m.rank === "leader"; });
  const members = MEMBERS.filter(function (m) { return m.rank !== "leader"; });

  /* ------------------------------------------------------------- site text */

  function paintSiteText() {
    document.querySelectorAll("[data-site-name]").forEach(function (el) {
      el.textContent = SITE.name;
    });
    document.querySelectorAll("[data-site-tagline]").forEach(function (el) {
      el.textContent = SITE.tagline;
    });
    document.querySelectorAll("[data-site-initial]").forEach(function (el) {
      el.textContent = SITE.name.slice(0, 1).toUpperCase();
    });
    document.querySelectorAll("[data-site-founded]").forEach(function (el) {
      el.textContent = SITE.founded;
    });
    document.querySelectorAll("[data-site-footer]").forEach(function (el) {
      el.textContent = SITE.footer;
    });
    document.querySelectorAll("[data-count-total]").forEach(function (el) {
      el.textContent = String(MEMBERS.length);
    });
    document.querySelectorAll("[data-count-leaders]").forEach(function (el) {
      el.textContent = String(leaders.length);
    });
    document.querySelectorAll("[data-count-members]").forEach(function (el) {
      el.textContent = String(members.length);
    });
    document.title = SITE.name + " — Roster";
    document.documentElement.style.setProperty("--accent", SITE.accent);
  }

  /* ------------------------------------------------------------------ tile */

  function tileMarkup(member) {
    const accent = member.accent || SITE.accent;
    const banner = member.banner
      ? '<img src="' + esc(member.banner) + '" alt="" loading="lazy">'
      : "";
    const avatar = member.avatar
      ? '<img src="' + esc(member.avatar) + '" alt="' + esc(member.name) + '" loading="lazy">'
      : '<span class="initials">' + esc(F.initials(member.name)) + "</span>";
    const rank = member.rank === "leader"
      ? '<span class="tile-rank">Leader</span>'
      : "";

    return (
      '<a class="tile" href="profile.html?id=' + encodeURIComponent(member.id) + '"' +
      ' style="--tile-accent:' + esc(accent) + '"' +
      ' aria-label="' + esc(member.name + " — " + member.role) + '">' +
        rank +
        '<div class="tile-banner">' + banner + "</div>" +
        '<div class="tile-avatar-wrap">' +
          '<div class="tile-avatar">' + avatar + "</div>" +
        "</div>" +
        '<div class="tile-body">' +
          '<div class="tile-name">' + esc(member.name) + "</div>" +
          '<div class="tile-role">' + esc(member.role) + "</div>" +
        "</div>" +
      "</a>"
    );
  }

  /* -------------------------------------------------------------- filtering */

  function matches(member) {
    if (activeFilter === "leader" && member.rank !== "leader") return false;
    if (activeFilter === "member" && member.rank === "leader") return false;
    if (!query) return true;

    const haystack = [member.name, member.role, member.bio, member.quote]
      .concat((member.tags || []).map(function (t) { return t.text; }))
      .join(" ")
      .toLowerCase();

    return haystack.indexOf(query) !== -1;
  }

  function render() {
    const leaderList = leaders.filter(matches);
    const memberList = members.filter(matches);

    // no leaders in the data at all: drop the row instead of showing an empty shelf
    const leadersSection = document.getElementById("leadersSection");
    if (leadersSection) leadersSection.hidden = leaders.length === 0;

    // same for members: an all-leaders roster gets no empty second row
    const membersSection = document.getElementById("membersSection");
    if (membersSection) membersSection.hidden = members.length === 0;

    document.querySelectorAll("[data-leaders-chip]").forEach(function (el) {
      el.hidden = leaders.length === 0;
    });

    document.querySelectorAll("[data-members-chip]").forEach(function (el) {
      el.hidden = members.length === 0;
    });

    leadersGrid.innerHTML = leaderList.length
      ? leaderList.map(tileMarkup).join("")
      : '<p class="empty-state">Walang tumugmang leader.</p>';

    membersGrid.innerHTML = memberList.length
      ? memberList.map(tileMarkup).join("")
      : '<p class="empty-state">Walang tumugmang member.</p>';
  }

  /* ------------------------------------------------------------------ wire */

  function bind() {
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        query = searchInput.value.trim().toLowerCase();
        render();
      });
    }

    filterButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeFilter = btn.dataset.filter;
        filterButtons.forEach(function (other) {
          other.setAttribute("aria-pressed", String(other === btn));
        });
        render();
      });
    });
  }

  F.initTheme();
  paintSiteText();
  bind();
  render();

  /* saved profiles win over data.js — API first, then this browser's copy */
  (async function hydrate() {
    let saved = {};
    if (window.SiteApi) saved = await window.SiteApi.all();
    if (!Object.keys(saved).length && window.Overrides) saved = window.Overrides.all();

    if (!Object.keys(saved).length) return;

    MEMBERS.forEach(function (member) {
      if (!saved[member.id]) return;
      Object.assign(member, window.Overrides.merge(member, saved[member.id]));
    });

    render();
  })();
})();
