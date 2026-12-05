/* ============================================================================
   FAMILY SITE — roster page
   Renders SITE + MEMBERS from js/data.js into the tile grid.
   ========================================================================== */

(function () {
  "use strict";

  const F = window.FamilySite;
  const esc = F.escapeHtml;

  const membersGrid = document.getElementById("membersGrid");
  const searchInput = document.getElementById("rosterSearch");

  let query = "";
  const members = MEMBERS;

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
    return (
      '<a class="tile" href="profile.html?id=' + encodeURIComponent(member.id) + '"' +
      ' style="--tile-accent:' + esc(accent) + '"' +
      ' aria-label="' + esc(member.name + " — " + (member.role || "Member")) + '">' +
        '<span class="tile-rank">HIGHBLOOD</span>' +
        '<div class="tile-banner">' + banner + "</div>" +
        '<div class="tile-avatar-wrap">' +
          '<div class="tile-avatar">' + avatar + "</div>" +
        "</div>" +
        '<div class="tile-body">' +
          '<div class="tile-name">' + esc(member.name) + "</div>" +
          '<div class="tile-role">' + esc(member.role || "Member") + "</div>" +
        "</div>" +
      "</a>"
    );
  }

  /* -------------------------------------------------------------- filtering */

  function matches(member) {
    if (!query) return true;

    const haystack = [member.name, member.role, member.bio, member.quote]
      .concat((member.tags || []).map(function (tag) {
        return tag.text === "Leader" ? "HIGHBLOOD" : tag.text;
      }))
      .join(" ")
      .toLowerCase();

    return haystack.indexOf(query) !== -1;
  }

  function render() {
    const memberList = members.filter(matches);
    const membersSection = document.getElementById("membersSection");
    if (membersSection) membersSection.hidden = members.length === 0;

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
