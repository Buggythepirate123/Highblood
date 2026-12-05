/* ============================================================================
   HIGHBLOOD — profile page
   Base data comes from js/data.js. The Vercel API (or the local editor copy)
   overrides it field by field, so a saved profile wins without a redeploy.
   ========================================================================== */

(function () {
  "use strict";

  const F = window.FamilySite;
  const esc = F.escapeHtml;
  const API = window.SiteApi;

  const $ = function (id) { return document.getElementById(id); };

  const params = new URLSearchParams(window.location.search);
  const memberId = (params.get("id") || "").trim().toLowerCase();
  const base = MEMBERS.find(function (m) { return m.id === memberId; });

  /* ------------------------------------------------------------ site chrome */

  document.querySelectorAll("[data-site-name]").forEach(function (el) {
    el.textContent = SITE.name;
  });
  document.querySelectorAll("[data-site-initial]").forEach(function (el) {
    el.textContent = SITE.name.slice(0, 1).toUpperCase();
  });
  document.querySelectorAll("[data-site-footer]").forEach(function (el) {
    el.textContent = SITE.footer;
  });

  F.initTheme();

  /* ------------------------------------------------------------ not found */

  if (!base) {
    $("profileMain").querySelectorAll("section").forEach(function (section) {
      if (section.id !== "notFound") section.hidden = true;
    });
    $("notFound").hidden = false;
    $("welcomeScreen").hidden = true;
    $("musicControl").hidden = true;
    document.title = "Hindi mahanap — " + SITE.name;
    return;
  }

  const editLink = $("editProfileLink");
  if (editLink && API) {
    API.whoami().then(function (who) {
      if (!who || !who.id || (who.id !== memberId && !who.admin)) return;
      editLink.href = "editor.html?id=" + encodeURIComponent(memberId);
      editLink.hidden = false;
    });
  }

  /* ---------------------------------------------------------------- helpers */

  function applyAccent(hex) {
    document.documentElement.style.setProperty("--accent", hex);
    document.documentElement.style.setProperty(
      "--accent-soft",
      "color-mix(in srgb, " + hex + " 18%, transparent)"
    );
  }

  function avatarMarkup(m) {
    if (m.avatar) {
      return '<img class="avatar-img" src="' + esc(m.avatar) + '" alt="' + esc(m.name) + '">';
    }
    return '<span class="initials">' + esc(F.initials(m.name)) + "</span>";
  }

  /* --------------------------------------------------------------- render */

  function render(member) {
    applyAccent(SITE.accent);
    document.title = member.name + " — " + SITE.name;

    $("avatarFrame").innerHTML = avatarMarkup(member);
    $("memberName").textContent = member.name;
    $("memberQuote").textContent = member.quote || "";
    $("memberQuote").hidden = !member.quote;
    $("memberBio").textContent = member.bio || "";
    $("memberBio").hidden = !member.bio;
    $("welcomeTitle").textContent = "Hello, I'm " + member.name;

    /* tags */
    const tagsEl = $("memberTags");
    tagsEl.innerHTML = (member.tags || [])
      .map(function (tag) {
        const label = tag.text === "Leader" ? "HIGHBLOOD" : tag.text;
        return '<span class="tag">' + F.tagIcon(tag.icon) + esc(label) + "</span>";
      })
      .join("");
    tagsEl.hidden = !(member.tags && member.tags.length);

    /* stats */
    const statsEl = $("statsGrid");
    if (member.stats && member.stats.length) {
      statsEl.hidden = false;
      statsEl.innerHTML = member.stats
        .map(function (stat) {
          return (
            '<div class="stat-card">' +
              "<h3>" + esc(stat.label) + "</h3>" +
              '<div class="value ' + esc(stat.tone || "") + '">' + esc(stat.value) + "</div>" +
            "</div>"
          );
        })
        .join("");
    } else {
      statsEl.hidden = true;
      statsEl.innerHTML = "";
    }

    /* banner — jpg, png or animated gif; gifs keep their full frame */
    const frame = $("bannerFrame");
    if (member.banner) {
      const crop = F.normalizeBannerCrop(member.bannerCrop);
      frame.classList.toggle("is-gif", !!crop || /\.gif(\?|$)/i.test(member.banner));
      const caption = member.bannerCaption || member.quote || "";
      frame.innerHTML =
        '<div class="banner-overlay">' +
          "<h2>" + esc(String(member.name).toUpperCase()) + "</h2>" +
          (caption ? "<p>" + esc(caption) + "</p>" : "") +
        "</div>";
      if (crop) {
        frame.insertBefore(F.bannerCropImage(member.banner, crop, member.name + " banner"), frame.firstChild);
      } else {
        frame.insertAdjacentHTML(
          "afterbegin",
          '<img src="' + esc(member.banner) + '" alt="' + esc(member.name) + ' banner">'
        );
      }
      $("bannerSection").hidden = false;
    } else {
      $("bannerSection").hidden = true;
    }

    /* details accordion */
    const items = (member.details && member.details.items) || [];
    if (items.length) {
      $("detailsList").innerHTML =
        '<details class="build-card" open>' +
          '<summary class="build-header">' +
            '<span class="build-title"><span class="build-title-icon" aria-hidden="true">▦</span> ' +
              esc(member.details.title || "Details") +
            "</span>" +
            '<span class="build-count">' + items.length + " ITEMS " +
              '<span class="build-chevron" aria-hidden="true">⌄</span></span>' +
          "</summary>" +
          '<dl class="build-parts">' +
            items
              .map(function (item) {
                const value = String(item.label).toLowerCase() === "role"
                  ? (member.role || item.value || "Member")
                  : item.value;
                return (
                  '<div class="build-row">' +
                    '<dt class="build-label"><span class="part-icon" aria-hidden="true">' +
                      esc(item.icon || "▦") +
                    "</span>" + esc(item.label) + "</dt>" +
                    '<dd class="build-value">' + esc(value) + "</dd>" +
                  "</div>"
                );
              })
              .join("") +
          "</dl>" +
        "</details>";
      $("detailsSection").hidden = false;
    } else {
      $("detailsSection").hidden = true;
    }

    /* cards */
    const cardItems = (member.cards && member.cards.items) || [];
    if (cardItems.length) {
      $("cardsHeading").textContent = member.cards.title || "Favorites";
      $("cardsGrid").innerHTML = cardItems
        .map(function (card) {
          return (
            '<article class="info-card">' +
              "<h4>" + esc(card.title) + "</h4>" +
              "<span>" + esc(card.sub || "") + "</span>" +
            "</article>"
          );
        })
        .join("");
      $("cardsSection").hidden = false;
    } else {
      $("cardsSection").hidden = true;
    }

    /* socials */
    const socials = (member.socials || []).filter(function (s) {
      return s && s.href && s.href !== "#";
    });
    if (socials.length) {
      $("socialsGrid").innerHTML = socials
        .map(function (social) {
          const external = /^https?:/i.test(social.href);
          return (
            '<a class="social-btn' + (F.socialStroke(social.type) ? " stroke" : "") + '"' +
            ' href="' + esc(social.href) + '"' +
            (external ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" +
              F.socialIcon(social.type) +
              "<span>" + esc(social.label) + "</span>" +
            "</a>"
          );
        })
        .join("");
      $("socialsSection").hidden = false;
    } else {
      $("socialsSection").hidden = true;
    }

    startMusic(member);
  }

  /* ------------------------------------------------------- welcome curtain */

  const welcome = $("welcomeScreen");
  let dismissed = false;
  let musicStartRequested = false;

  function dismissWelcome() {
    if (dismissed) return;
    dismissed = true;
    musicStartRequested = true;
    playCurrentTrack();
    welcome.classList.add("is-leaving");
    window.setTimeout(function () { welcome.hidden = true; }, 620);
  }

  welcome.addEventListener("click", dismissWelcome);
  document.addEventListener("keydown", function (event) {
    if (dismissed) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault();
      dismissWelcome();
    }
  });

  /* ----------------------------------------------------------- music player */

  const audio = $("backgroundMusic");
  const control = $("musicControl");
  const defaultVolume = 0.5;
  let musicWired = false;
  let tracks = [];
  let index = 0;
  audio.volume = defaultVolume;

  function syncVolumeControls() {
    const slider = $("musicVolumeSlider");
    const volume = Math.round(audio.volume * 100);
    slider.value = String(volume);
    slider.setAttribute("aria-valuetext", volume + "%");
    $("musicVolume").setAttribute("aria-pressed", String(audio.muted));
    $("musicVolume").setAttribute("aria-label", audio.muted ? "Unmute music" : "Mute music");
  }

  /* a track is either a file (src) or an external link (url) */

  function linkInfo(url) {
    const raw = String(url || "");

    const yt = raw.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (yt) {
      return {
        kind: "youtube",
        src: "https://www.youtube.com/embed/" + yt[1] + "?rel=0&playsinline=1"
      };
    }

    const sp = raw.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|artist)\/([A-Za-z0-9]+)/);
    if (sp) {
      return {
        kind: "spotify",
        src: "https://open.spotify.com/embed/" + sp[1] + "/" + sp[2] + "?theme=0"
      };
    }

    if (/soundcloud\.com/i.test(raw)) {
      return {
        kind: "soundcloud",
        src: "https://w.soundcloud.com/player/?url=" + encodeURIComponent(raw) +
          "&color=%23e01e2f&hide_related=true&show_comments=false"
      };
    }

    return null;
  }

  function trackKind(track) {
    if (track.url) return linkInfo(track.url) ? "link" : "bad";
    return track.src ? "file" : "bad";
  }

  function isPlaying() {
    const track = tracks[index];
    if (track && trackKind(track) === "link") {
      return !!$("musicEmbed").querySelector("iframe");
    }
    return !audio.paused;
  }

  function clock(seconds) {
    if (!isFinite(seconds) || seconds < 0) return "0:00";
    const total = Math.floor(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function setPlaying(playing, kind) {
    const toggle = $("musicToggle");
    toggle.setAttribute("aria-pressed", String(playing));

    const isLink = kind === "link";
    $("musicLabel").textContent = playing ? (isLink ? "Stop" : "Pause") : "Play";

    // svg elements have no .hidden property - flip the attribute instead
    if (playing && !isLink) {
      $("musicPlayIcon").setAttribute("hidden", "");
      $("musicPauseIcon").removeAttribute("hidden");
    } else {
      $("musicPlayIcon").removeAttribute("hidden");
      $("musicPauseIcon").setAttribute("hidden", "");
    }

    toggle.setAttribute("aria-label", playing
      ? (isLink ? "Stop this song" : "Pause background music")
      : "Play background music");
  }

  function showAudioError() {
    if (!tracks[index] || trackKind(tracks[index]) !== "file") return;
    setPlaying(false, "file");
    $("musicArtist").textContent = "Hindi ma-play ang audio file. Subukan ang valid na MP3, M4A, o WAV.";
    $("musicArtist").hidden = false;
  }

  function paintProgress() {
    const duration = audio.duration || 0;
    const ratio = duration ? Math.min(1, audio.currentTime / duration) : 0;
    $("musicProgressFill").style.width = (ratio * 100).toFixed(2) + "%";
    $("musicProgress").setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
    $("musicCurrent").textContent = clock(audio.currentTime);
    $("musicDuration").textContent = clock(duration);
  }

  function clearEmbed() {
    const box = $("musicEmbed");
    box.innerHTML = "";
    box.hidden = true;
    box.className = "music-embed";
  }

  function showEmbed(track, link, autoplay) {
    const box = $("musicEmbed");
    box.className = "music-embed is-" + link.kind;
    box.hidden = false;

    if (!autoplay) {
      box.innerHTML = '<button class="music-embed-start" type="button">Pindutin ang Play</button>';
      return;
    }

    const src = link.kind === "youtube" ? link.src + "&autoplay=1" : link.src;
    box.innerHTML =
      '<iframe src="' + esc(src) + '" title="' + esc(track.title || "Song") + '"' +
      ' loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; clipboard-write"' +
      ' referrerpolicy="strict-origin-when-cross-origin"></iframe>';
  }

  function handlePlayError(err) {
    if (err && err.name === "NotAllowedError") {
      setPlaying(false, "file");
      $("musicArtist").textContent = "Pindutin ang Play para simulan ang kanta.";
      $("musicArtist").hidden = false;
      return;
    }
    showAudioError();
  }

  function playCurrentTrack() {
    if (!tracks.length) return;
    const track = tracks[index];
    if (trackKind(track) === "link") {
      showEmbed(track, linkInfo(track.url), true);
      setPlaying(true, "link");
    } else if (trackKind(track) === "file") {
      audio.play().catch(handlePlayError);
    }
  }

  function loadTrack(i, autoplay) {
    index = (i + tracks.length) % tracks.length;
    const track = tracks[index];
    const kind = trackKind(track);

    $("musicTitle").textContent = track.title || "Track " + (index + 1);
    $("musicCount").textContent = (index + 1) + " / " + tracks.length;

    const link = kind === "link" ? linkInfo(track.url) : null;
    const sub = track.artist || (link ? link.kind : "");
    $("musicArtist").textContent = sub;
    $("musicArtist").hidden = !sub;

    if (link) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();

      $("musicProgress").hidden = true;
      $("musicTime").hidden = true;
      $("musicVolume").hidden = true;
      $("musicVolumeSlider").parentElement.hidden = true;
      $("musicCurrent").textContent = "0:00";
      $("musicDuration").textContent = "0:00";

      showEmbed(track, link, !!autoplay);
      setPlaying(!!autoplay, "link");
      return;
    }

    clearEmbed();
    $("musicProgress").hidden = false;
    $("musicTime").hidden = false;
    $("musicVolume").hidden = false;
    $("musicVolumeSlider").parentElement.hidden = false;

    if (kind === "bad") {
      audio.pause();
      audio.removeAttribute("src");
      $("musicTitle").textContent = track.title || "Sirang link";
      $("musicArtist").textContent = "Walang mapatugtog — check ang link";
      $("musicArtist").hidden = false;
      $("musicProgressFill").style.width = "0%";
      $("musicCurrent").textContent = "0:00";
      $("musicDuration").textContent = "0:00";
      setPlaying(false, "file");
      return;
    }

    audio.src = track.src;

    $("musicProgressFill").style.width = "0%";
    $("musicProgress").setAttribute("aria-valuenow", "0");
    $("musicCurrent").textContent = "0:00";
    $("musicDuration").textContent = "0:00";

    if (autoplay) {
      audio.play().catch(handlePlayError);
    } else {
      setPlaying(false, "file");
    }
  }

  function startMusic(member) {
    tracks = (member.tracks || []).filter(function (t) {
      return t && (t.src || t.url);
    });

    if (!tracks.length) {
      control.hidden = true;
      return;
    }

    control.hidden = false;
    if (musicWired) {
      loadTrack(0, false);
      if (musicStartRequested) playCurrentTrack();
      return;
    }
    musicWired = true;

    $("musicToggle").addEventListener("click", function () {
      const track = tracks[index];

      // link track: Play builds the embed, Stop tears it down
      if (trackKind(track) === "link") {
        const box = $("musicEmbed");
        if (box.querySelector("iframe")) {
          showEmbed(track, linkInfo(track.url), false);
          setPlaying(false, "link");
        } else {
          showEmbed(track, linkInfo(track.url), true);
          setPlaying(true, "link");
        }
        return;
      }

      if (audio.paused) {
        audio.play().catch(handlePlayError);
      } else {
        audio.pause();
      }
    });

    // the placeholder button inside the embed box also starts the song
    $("musicEmbed").addEventListener("click", function (event) {
      if (!event.target.closest(".music-embed-start")) return;
      const track = tracks[index];
      showEmbed(track, linkInfo(track.url), true);
      setPlaying(true, "link");
    });

    audio.addEventListener("play", function () { setPlaying(true, "file"); });
    audio.addEventListener("pause", function () { setPlaying(false, "file"); });
    audio.addEventListener("error", showAudioError);
    audio.addEventListener("ended", function () { loadTrack(index + 1, true); });
    audio.addEventListener("timeupdate", paintProgress);
    audio.addEventListener("loadedmetadata", paintProgress);
    audio.addEventListener("durationchange", paintProgress);

    $("musicProgress").addEventListener("click", function (event) {
      if (!audio.duration) return;
      const box = event.currentTarget.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      audio.currentTime = ratio * audio.duration;
      paintProgress();
    });

    $("musicProgress").addEventListener("keydown", function (event) {
      if (!audio.duration) return;
      if (event.key === "ArrowRight") {
        audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
        event.preventDefault();
      } else if (event.key === "ArrowLeft") {
        audio.currentTime = Math.max(0, audio.currentTime - 5);
        event.preventDefault();
      }
    });

    $("musicVolumeSlider").addEventListener("input", function (event) {
      audio.volume = Number(event.currentTarget.value) / 100;
      if (audio.volume > 0 && audio.muted) audio.muted = false;
      syncVolumeControls();
    });

    $("musicVolume").addEventListener("click", function () {
      audio.muted = !audio.muted;
      syncVolumeControls();
    });

    audio.addEventListener("volumechange", syncVolumeControls);
    $("nextTrack").addEventListener("click", function () { loadTrack(index + 1, isPlaying()); });
    $("previousTrack").addEventListener("click", function () { loadTrack(index - 1, isPlaying()); });

    loadTrack(0, false);
    if (musicStartRequested) playCurrentTrack();
  }

  /* ------------------------------------------------------------------ boot */

  (async function boot() {
    let saved = null;

    if (API) {
      saved = await API.get(memberId);
    }
    if (!saved && window.Overrides) {
      saved = window.Overrides.get(memberId);
    }

    render(window.Overrides ? window.Overrides.merge(base, saved) : base);
  })();
})();
