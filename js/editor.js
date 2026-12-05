/* ============================================================================
   HIGHBLOOD — profile editor
   Unlock with the member code, edit your own page, upload photos and music.
   Saves to the Vercel API when it exists, otherwise to this browser only.
   ========================================================================== */

(function () {
  "use strict";

  const F = window.FamilySite;
  const esc = F.escapeHtml;
  const API = window.SiteApi;
  const $ = function (id) { return document.getElementById(id); };
  const MIN_AUDIO_BYTES = 128;

  const TONES = [
    { value: "", label: "Normal" },
    { value: "neon", label: "Pula" },
    { value: "pink", label: "Rosas" }
  ];

  const state = {
    member: null,

    apiUp: false,
    localPreview: window.location.protocol === "file:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1",
    admin: false,
    draft: null,
    files: { avatar: null, banner: null },
    pendingBannerCrop: null,
    tracks: [],
    objectUrls: []
  };
  let cropSession = null;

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

  /* ---------------------------------------------------------------- helpers */

  function trackUrl(url) {
    state.objectUrls.push(url);
    return url;
  }

  function releaseUrls() {
    state.objectUrls.forEach(function (url) {
      try { URL.revokeObjectURL(url); } catch (err) { /* already gone */ }
    });
    state.objectUrls = [];
  }

  function note(message, tone) {
    const el = $("saveState");
    el.textContent = message;
    el.dataset.tone = tone || "";
  }

  function optionList(values, current, labels) {
    return values
      .map(function (value, index) {
        const label = labels ? labels[index] : value || "Normal";
        return (
          '<option value="' + esc(value) + '"' +
          (value === current ? " selected" : "") + ">" + esc(label) + "</option>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------- gate */

  function renderGate() {
    if (state.apiUp || !state.localPreview) return;

    $("gateGrid").innerHTML = MEMBERS.map(function (m) {
      return (
        '<button class="gate-tile" type="button" data-id="' + esc(m.id) + '">' +
          '<span class="gate-avatar">' +
            (m.avatar
              ? '<img src="' + esc(m.avatar) + '" alt="">'
              : '<span class="initials">' + esc(F.initials(m.name)) + "</span>") +
          "</span>" +
          "<strong>" + esc(m.name) + "</strong>" +
          "<span>" + esc(m.role) + "</span>" +
        "</button>"
      );
    }).join("");

    $("gateGrid").addEventListener("click", function (event) {
      const tile = event.target.closest(".gate-tile");
      if (!tile) return;
      state.member = MEMBERS.find(function (m) { return m.id === tile.dataset.id; }) || null;
      $("gateGrid").querySelectorAll(".gate-tile").forEach(function (el) {
        el.classList.toggle("is-active", el === tile);
      });
      $("gateError").hidden = true;
      openEditor();
    });
  }

  function paintAdminSwitch() {
    const sel = $("adminSwitch");
    if (!sel) return;
    sel.hidden = !(state.apiUp && state.admin);
    if (sel.hidden) return;
    sel.innerHTML = MEMBERS.map(function (m) {
      return (
        '<option value="' + esc(m.id) + '"' + (m.id === state.member.id ? " selected" : "") + ">" +
        esc(m.name) + "</option>"
      );
    }).join("");
  }

  async function openEditor() {
    const remote = state.apiUp ? await API.get(state.member.id) : null;
    const local = window.Overrides.get(state.member.id);
    const source = remote || local || {};
    state.draft = window.Overrides.merge(state.member, source);

    state.files = { avatar: null, banner: null };
    state.pendingBannerCrop = null;
    state.tracks = [];
    releaseUrls();

    $("editorGate").hidden = true;
    $("editorPanel").hidden = false;
    fillForm(state.draft);

    $("previewLink").href = "profile.html?id=" + encodeURIComponent(state.member.id);
    $("editorName").textContent = state.draft.name;
    renderEditorAvatar();
    paintAdminSwitch();

    note(
      state.apiUp
        ? "Live mode — naka-save sa server, kita agad ng lahat."
        : "Local mode — sa browser mo lang ito. I-copy ang block para i-publish.",
      state.apiUp ? "ok" : "warn"
    );
    window.scrollTo(0, 0);
  }

  function renderEditorAvatar() {
    const box = $("editorAvatar");
    const url = state.draft && state.draft.avatar;
    box.innerHTML = url
      ? '<img src="' + esc(url) + '" alt="">'
      : esc(F.initials((state.draft && state.draft.name) || "?"));
  }

  /* --------------------------------------------------------------- the form */

  function fillForm(data) {
    $("fName").value = data.name || "";
    $("fRole").value = data.role || "";
    $("fQuote").value = data.quote || "";
    $("fBio").value = data.bio || "";
    $("fBannerCaption").value = data.bannerCaption || "";
    $("fTags").value = (data.tags || [])
      .map(function (t) { return (t.icon || "check") + ":" + (t.text || ""); })
      .join(", ");

    $("fDetailsTitle").value = (data.details && data.details.title) || "The Setup";
    $("fCardsTitle").value = (data.cards && data.cards.title) || "Favorites";

    renderStats(data.stats || []);
    renderDetails((data.details && data.details.items) || []);
    renderCards((data.cards && data.cards.items) || []);
    renderSocials(data.socials || []);
    state.tracks = (data.tracks || [])
      .filter(function (t) { return t && (t.src || t.url); })
      .map(function (t) {
        return {
          src: t.src || "",
          url: t.url || "",
          title: t.title || "",
          artist: t.artist || "",
          file: null
        };
      });
    renderTracks(state.tracks);

    renderAvatarPreview(data.avatar, false);
    renderBannerPreview(data.banner, false, data.bannerCrop);
  }

  function readTags() {
    return $("fTags").value
      .split(",")
      .map(function (chunk) { return chunk.trim(); })
      .filter(Boolean)
      .map(function (chunk) {
        const split = chunk.indexOf(":");
        if (split < 0) return { icon: "check", text: chunk };
        return { icon: chunk.slice(0, split).trim() || "check", text: chunk.slice(split + 1).trim() };
      })
      .filter(function (tag) { return tag.text; });
  }

  /* ------------------------------------------------------------ row builders */

  function rows(container, items, build) {
    container.innerHTML = items.map(build).join("");
  }

  function readRows(container, keys) {
    return Array.prototype.map
      .call(container.querySelectorAll("[data-row]"), function (row) {
        const out = {};
        keys.forEach(function (key) {
          const field = row.querySelector('[data-k="' + key + '"]');
          out[key] = field ? field.value.trim() : "";
        });
        return out;
      })
      .filter(function (row) {
        return Object.keys(row).some(function (key) { return row[key]; });
      });
  }

  function delButton() {
    return '<button class="row-del" type="button" aria-label="Remove">×</button>';
  }

  function renderStats(items) {
    rows($("statsRows"), items, function (stat) {
      return (
        '<div class="row row-stat" data-row>' +
          '<input data-k="label" type="text" value="' + esc(stat.label || "") + '" placeholder="Label">' +
          '<input data-k="value" type="text" value="' + esc(stat.value || "") + '" placeholder="Value">' +
          '<select data-k="tone">' +
            optionList(TONES.map(function (t) { return t.value; }), stat.tone || "",
              TONES.map(function (t) { return t.label; })) +
          "</select>" +
          delButton() +
        "</div>"
      );
    });
  }

  function renderDetails(items) {
    rows($("detailRows"), items, function (item) {
      return (
        '<div class="row row-detail" data-row>' +
          '<input data-k="icon" type="text" class="narrow" value="' + esc(item.icon || "▦") + '" maxlength="2">' +
          '<input data-k="label" type="text" value="' + esc(item.label || "") + '" placeholder="Label">' +
          '<input data-k="value" type="text" value="' + esc(item.value || "") + '" placeholder="Value">' +
          delButton() +
        "</div>"
      );
    });
  }

  function renderCards(items) {
    rows($("cardRows"), items, function (item) {
      return (
        '<div class="row row-card" data-row>' +
          '<input data-k="title" type="text" value="' + esc(item.title || "") + '" placeholder="Pamagat">' +
          '<input data-k="sub" type="text" value="' + esc(item.sub || "") + '" placeholder="Detalye">' +
          delButton() +
        "</div>"
      );
    });
  }

  function renderSocials(items) {
    rows($("socialRows"), items, function (item) {
      return (
        '<div class="row row-social" data-row>' +
          '<input data-k="type" type="text" value="' + esc(item.type || "") + '" placeholder="Platform (Facebook, Twitch…)">' +
          '<input data-k="label" type="text" value="' + esc(item.label || "") + '" placeholder="Label">' +
          '<input data-k="href" type="text" value="' + esc(item.href || "") + '" placeholder="https://…">' +
          delButton() +
        "</div>"
      );
    });
  }

  function renderTracks(items) {
    const container = $("trackRows");
    if (!items.length) {
      container.innerHTML = '<p class="editor-hint">Wala pang kanta.</p>';
      return;
    }
    container.innerHTML = items
      .map(function (item, index) {
        const source = item.file
          ? "file: " + shortName(item.file.name)
          : (item.src ? "file: " + shortSrc(item.src) : "");
        return (
          '<div class="row row-track" data-track="' + index + '">' +
            '<input data-k="title" type="text" value="' + esc(item.title || "") + '" placeholder="Pamagat">' +
            '<input data-k="artist" type="text" value="' + esc(item.artist || "") + '" placeholder="Artist">' +
            '<input data-k="url" type="text" value="' + esc(item.url || "") + '" placeholder="YouTube / Spotify link">' +
            '<span class="row-src" title="' + esc(source) + '">' + esc(source) + "</span>" +
            '<button class="row-del" type="button" aria-label="Remove">×</button>' +
          "</div>"
        );
      })
      .join("");
  }

  function shortName(name) {
    return String(name || "").slice(0, 26);
  }

  function shortSrc(src) {
    if (!src) return "";
    if (src.indexOf("data:") === 0) return "local file";
    const parts = src.split("/");
    return parts[parts.length - 1].slice(0, 26);
  }

  /* ------------------------------------------------------------ media preview */

  function releasePreviewUrl(box) {
    const image = box.querySelector("img");
    if (!image || image.src.indexOf("blob:") !== 0) return;

    URL.revokeObjectURL(image.src);
    state.objectUrls = state.objectUrls.filter(function (url) {
      return url !== image.src;
    });
  }

  function renderAvatarPreview(src, isNew) {
    const box = $("avatarPreview");
    releasePreviewUrl(box);
    box.innerHTML = src
      ? '<img src="' + esc(src) + '" alt="">'
      : '<span class="initials">' + esc(F.initials($("fName").value || "?")) + "</span>";
    $("avatarDownload").hidden = !isNew;
    $("avatarRemove").hidden = !src;
  }

  function renderBannerPreview(src, isNew, crop) {
    const box = $("bannerPreview");
    releasePreviewUrl(box);
    box.innerHTML = "";
    if (src) {
      box.appendChild(F.bannerCropImage(src, crop, ""));
    } else {
      box.innerHTML = "<span>Wala pang banner</span>";
    }
    $("bannerDownload").hidden = !isNew;
    $("bannerRemove").hidden = !src;
  }

  function renderCropSelection() {
    if (!cropSession || !cropSession.selection) return;
    const selection = cropSession.selection;
    const box = $("cropSelection");
    box.style.left = selection.left * cropSession.stageWidth + "px";
    box.style.top = selection.top * cropSession.stageHeight + "px";
    box.style.width = (selection.right - selection.left) * cropSession.stageWidth + "px";
    box.style.height = (selection.bottom - selection.top) * cropSession.stageHeight + "px";
  }

  function renderCropImage() {
    if (!cropSession || !cropSession.image) return false;

    const stage = $("cropStage");
    const image = cropSession.image;
    if (!image.naturalWidth || !image.naturalHeight) return false;
    const dialog = stage.parentElement;
    const dialogStyle = window.getComputedStyle(dialog);
    const availableWidth = dialog.clientWidth -
      parseFloat(dialogStyle.paddingLeft) -
      parseFloat(dialogStyle.paddingRight);
    const isMobile = window.matchMedia("(max-width: 720px)").matches;
    const availableHeight = window.innerHeight * (isMobile ? 0.5 : 0.58);
    const scale = Math.min(
      availableWidth / image.naturalWidth,
      availableHeight / image.naturalHeight
    );
    if (!Number.isFinite(scale) || scale <= 0) return false;

    cropSession.stageWidth = image.naturalWidth * scale;
    cropSession.stageHeight = image.naturalHeight * scale;
    if (!cropSession.selection) {
      cropSession.selection = { left: 0, top: 0, right: 1, bottom: 1 };
    }

    stage.style.width = cropSession.stageWidth + "px";
    stage.style.height = cropSession.stageHeight + "px";

    const cropImage = $("cropImage");
    cropImage.style.width = "100%";
    cropImage.style.height = "100%";
    renderCropSelection();
    return true;
  }

  function closeCrop() {
    if (cropSession && cropSession.url) URL.revokeObjectURL(cropSession.url);
    cropSession = null;
    $("cropApply").disabled = false;
    $("cropImage").removeAttribute("src");
    $("cropModal").hidden = true;
  }

  function openCrop(file, kind) {
    if (cropSession) closeCrop();
    const url = URL.createObjectURL(file);
    const image = new Image();
    const session = {
      file: file,
      kind: kind,
      image: image,
      url: url,
      selection: null,
      dragging: false
    };
    cropSession = session;
    image.onload = function () {
      if (cropSession !== session) return;
      $("cropTitle").textContent = kind === "avatar" ? "I-crop ang avatar" : "I-crop ang banner";
      const isGif = file.type.toLowerCase() === "image/gif";
      $("cropHint").textContent = isGif && kind === "banner"
        ? "Animated GIF ang source; sa profile display lang gagawin ang crop para manatili ang animation."
        : isGif
          ? "Ang GIF avatar ay gagawing still image kapag kinrop."
          : "Buong larawan muna ang makikita. I-drag para gumawa ng crop area; hawakan ang mga handle para baguhin ang laki, o i-drag sa loob para ilipat.";
      $("cropImage").src = url;
      $("cropApply").disabled = true;
      $("cropModal").hidden = false;
      window.requestAnimationFrame(function () {
        if (cropSession !== session) return;
        if (renderCropImage()) $("cropApply").disabled = false;
      });
      $("cropApply").focus();
    };
    image.onerror = function () {
      if (cropSession !== session) return;
      closeCrop();
      note("Hindi mabuksan ang larawang ito para i-crop.", "bad");
    };
    image.src = url;
  }

  function applyCrop() {
    if (!cropSession) return;

    const session = cropSession;
    const applyButton = $("cropApply");
    const image = session.image;
    if (!image.naturalWidth || !image.naturalHeight || !session.selection) {
      note("Hindi pa handa ang larawan para i-crop. Subukan ulit.", "bad");
      return;
    }

    const sourceX = session.selection.left * image.naturalWidth;
    const sourceY = session.selection.top * image.naturalHeight;
    const sourceWidth = (session.selection.right - session.selection.left) * image.naturalWidth;
    const sourceHeight = (session.selection.bottom - session.selection.top) * image.naturalHeight;
    if (sourceWidth <= 0 || sourceHeight <= 0) {
      note("Pumili muna ng crop area sa larawan.", "bad");
      return;
    }

    if (session.kind === "banner" && session.file.type.toLowerCase() === "image/gif") {
      const crop = F.normalizeBannerCrop(session.selection);
      if (!crop) {
        note("Hindi wasto ang crop area. Subukan ulit.", "bad");
        return;
      }

      state.files.banner = session.file;
      state.pendingBannerCrop = crop;
      const previewUrl = trackUrl(session.url);
      session.url = null;
      renderBannerPreview(previewUrl, true, crop);
      closeCrop();
      note("GIF crop ready; animation retained. Pindutin ang Save para i-upload.", "warn");
      return;
    }

    if (session.kind === "banner") state.pendingBannerCrop = null;

    const outputScale = Math.min(1, 2400 / sourceWidth, 2400 / sourceHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * outputScale));
    canvas.height = Math.max(1, Math.round(sourceHeight * outputScale));

    const context = canvas.getContext("2d");
    if (!context) {
      note("Hindi maihanda ang crop. Subukan ulit.", "bad");
      return;
    }

    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const mime = session.file.type === "image/jpeg" || session.file.type === "image/webp"
      ? session.file.type
      : "image/png";
    applyButton.disabled = true;
    canvas.toBlob(function (blob) {
      if (cropSession !== session) return;
      applyButton.disabled = false;
      if (!blob) {
        note("Hindi ma-export ang crop. Subukan ulit.", "bad");
        return;
      }

      const extension = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
      const name = session.file.name.replace(/\.[^.]+$/, "") + "-cropped." + extension;
      const croppedFile = new File([blob], name, { type: blob.type, lastModified: Date.now() });
      state.files[session.kind] = croppedFile;
      const previewUrl = trackUrl(URL.createObjectURL(croppedFile));

      if (session.kind === "avatar") {
        renderAvatarPreview(previewUrl, true);
      } else {
        renderBannerPreview(previewUrl, true, null);
      }

      closeCrop();
      note("Crop ready. Pindutin ang Save para i-upload.", "warn");
    }, mime, mime === "image/jpeg" || mime === "image/webp" ? 0.92 : undefined);
  }

  /* ------------------------------------------------------------------- save */

  function collect() {
    const draft = state.draft || {};
    const profile = {
      name: $("fName").value.trim(),
      role: $("fRole").value.trim(),
      accent: SITE.accent,
      quote: $("fQuote").value.trim(),
      bio: $("fBio").value.trim(),
      bannerCaption: $("fBannerCaption").value.trim(),
      tags: readTags(),
      stats: readRows($("statsRows"), ["label", "value", "tone"]),
      details: {
        title: $("fDetailsTitle").value.trim() || "The Setup",
        items: readRows($("detailRows"), ["icon", "label", "value"])
      },
      cards: {
        title: $("fCardsTitle").value.trim() || "Favorites",
        items: readRows($("cardRows"), ["title", "sub"])
      },
      socials: readRows($("socialRows"), ["type", "label", "href"]),
      avatar: draft.avatar || "",
      banner: draft.banner || "",
      bannerCrop: draft.bannerCrop || null,
      tracks: state.tracks
        .filter(function (t) { return t.src || t.url || t.file; })
        .map(function (t) {
          return {
            src: t.src || "",
            url: t.url || "",
            title: t.title || "",
            artist: t.artist || ""
          };
        })
    };
    return profile;
  }

  function reason(err) {
    return (err && err.message) ? err.message : "bigo";
  }

  /* one button, every attachment: avatar, banner, then each song in order.
     A single bad file never cancels the rest of the save. */
  async function save() {
    if (!state.member) return;

    const pending = state.tracks.filter(function (t) { return t.file; });
    const total = (state.files.avatar ? 1 : 0) + (state.files.banner ? 1 : 0) + pending.length;
    const problems = [];
    let step = 0;

    $("saveBtn").disabled = true;
    note(total ? "Sinisimulan…" : "Sinisave…");

    function tick(label) {
      step++;
      note(total > 1
        ? "Nag-a-upload " + step + "/" + total + " — " + label + "…"
        : "Nag-a-upload " + label + "…");
    }

    try {
      const profile = collect();

      if (state.files.avatar) {
        tick("avatar");
        try {
          profile.avatar = state.apiUp
            ? await API.upload(state.member.id, state.files.avatar)
            : await localDataUrl(state.files.avatar, "avatar");
          state.files.avatar = null;
        } catch (err) {
          problems.push("avatar — " + reason(err));
        }
      }

      if (state.files.banner) {
        tick("banner");
        try {
          profile.banner = state.apiUp
            ? await API.upload(state.member.id, state.files.banner)
            : await localDataUrl(state.files.banner, "banner");
          profile.bannerCrop = state.pendingBannerCrop;
          state.files.banner = null;
          state.pendingBannerCrop = null;
        } catch (err) {
          problems.push("banner — " + reason(err));
        }
      }

      if (pending.length) {
        const uploaded = [];
        for (const track of state.tracks) {
          const label = track.title || (track.file ? track.file.name : "kanta");

          if (!track.file) {
            if (track.src || track.url) {
              uploaded.push({
                src: track.src || "",
                url: track.url || "",
                title: track.title,
                artist: track.artist
              });
            }
            continue;
          }

          tick(label);
          try {
            const src = state.apiUp
              ? await API.upload(state.member.id, track.file)
              : await localAudio(track.file);
            uploaded.push({ src: src, url: "", title: track.title, artist: track.artist });
          } catch (err) {
            problems.push(label + " — " + reason(err));
            // a failed upload must not leave a dead blob: URL behind
            if (track.src && track.src.indexOf("blob:") !== 0) {
              uploaded.push({
                src: track.src,
                url: track.url || "",
                title: track.title,
                artist: track.artist
              });
            }
          }
        }
        profile.tracks = uploaded;
        state.tracks = uploaded.map(function (t) {
          return { src: t.src || "", url: t.url || "", title: t.title, artist: t.artist, file: null };
        });
      }

      state.draft = Object.assign({}, state.draft, profile);

      if (state.apiUp) {
        await API.save(state.member.id, profile);
      } else {
        const ok = window.Overrides.set(state.member.id, profile);
        if (!ok) problems.push("browser storage puno — paliitin ang larawan");
      }

      const done = state.apiUp
        ? "Saved. Kita na agad sa profile mo."
        : "Saved sa browser mo. I-copy ang block para i-publish.";
      note(problems.length ? done + " May hindi natuloy: " + problems.join("; ") : done,
        problems.length ? "warn" : (state.apiUp ? "ok" : "warn"));

      $("editorName").textContent = profile.name;
      renderEditorAvatar();
      renderAvatarPreview(profile.avatar, false);
      renderBannerPreview(profile.banner, false, profile.bannerCrop);
      renderTracks(profile.tracks || []);
      $("copyBlock").hidden = false;
    } catch (err) {
      note(reason(err), "bad");
    } finally {
      $("saveBtn").disabled = false;
    }
  }

  /* images are small enough to live in localStorage; audio never is */
  const LOCAL_IMAGE_LIMIT = 700 * 1024;

  function localAudio(file) {
    return Promise.reject(new Error(
      Math.round(file.size / 1024) + " KB — kailangan ng Vercel para ma-upload ang kanta"
    ));
  }

  function localDataUrl(file, kind) {
    if (file.size > LOCAL_IMAGE_LIMIT) {
      throw new Error(
        Math.round(file.size / 1024) + " KB, ang cap sa local mode ay 700 KB — " +
        "paliitin ito, o i-deploy sa Vercel para umabot sa 3 MB."
      );
    }
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(new Error("hindi mabasa ang file")); };
      reader.readAsDataURL(file);
    });
  }

  /* ---------------------------------------------------------------- export */

  function dataBlock() {
    const profile = collect();
    const keep = {
      id: state.member.id,
      name: profile.name,
      role: profile.role,
      rank: state.member.rank,

      avatar: profile.avatar,
      banner: profile.banner,
      bannerCrop: profile.bannerCrop,
      bannerCaption: profile.bannerCaption,
      accent: profile.accent,
      quote: profile.quote,
      bio: profile.bio,
      tags: profile.tags,
      stats: profile.stats,
      details: profile.details,
      cards: profile.cards,
      socials: profile.socials,
      tracks: (profile.tracks || []).map(function (t) {
        const out = { title: t.title, artist: t.artist };
        if (t.url) out.url = t.url;
        if (t.src) out.src = t.src;
        return out;
      })
    };
    return "  " + JSON.stringify(keep, null, 2).replace(/\n/g, "\n  ") + ",";
  }

  async function copyBlock() {
    const text = dataBlock();
    $("exportBox").hidden = false;
    $("exportBox").value = text;
    try {
      await navigator.clipboard.writeText(text);
      note("Naka-copy. I-paste sa js/data.js, palitan ang dating block.", "ok");
    } catch (err) {
      note("Nasa box sa ibaba — i-copy manually.", "warn");
    }
    $("exportBox").select();
  }

  function download(file, name) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function downloadAll() {
    let count = 0;
    if (state.files.avatar) {
      const ext = (state.files.avatar.name.split(".").pop() || "jpg").toLowerCase();
      download(state.files.avatar, state.member.id + "-avatar." + ext);
      count++;
    }
    if (state.files.banner) {
      const ext = (state.files.banner.name.split(".").pop() || "jpg").toLowerCase();
      download(state.files.banner, state.member.id + "-banner." + ext);
      count++;
    }
    state.tracks.forEach(function (track, index) {
      if (!track.file) return;
      const ext = (track.file.name.split(".").pop() || "mp3").toLowerCase();
      download(track.file, state.member.id + "-kanta-" + (index + 1) + "." + ext);
      count++;
    });
    note(
      count ? "Na-download ang " + count + " file. Ilagay sa images/ at media/." : "Walang bagong file.",
      count ? "ok" : "warn"
    );
  }

  /* ------------------------------------------------------------------ wiring */

  function bind() {
    $("saveBtn").addEventListener("click", save);
    $("copyBlock").addEventListener("click", copyBlock);
    $("downloadAll").addEventListener("click", downloadAll);

    $("logoutBtn").hidden = !state.apiUp;
    $("logoutBtn").addEventListener("click", async function () {
      await API.logout();
      window.location.href = "index.html";
    });

    $("resetBtn").addEventListener("click", function () {
      if (!state.member) return;
      if (!window.confirm("Burahin ang mga pagbabago mo sa browser?")) return;
      window.Overrides.clear(state.member.id);
      openEditor();
    });

    $("avatarFile").addEventListener("change", function (event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      openCrop(file, "avatar");
      event.target.value = "";
    });

    $("avatarRemove").addEventListener("click", function () {
      state.files.avatar = null;
      $("avatarFile").value = "";
      if (state.draft) state.draft.avatar = "";
      renderEditorAvatar();
      renderAvatarPreview("", false);
    });

    $("bannerFile").addEventListener("change", function (event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      openCrop(file, "banner");
      event.target.value = "";
    });

    $("bannerRemove").addEventListener("click", function () {
      state.files.banner = null;
      state.pendingBannerCrop = null;
      $("bannerFile").value = "";
      if (state.draft) {
        state.draft.banner = "";
        state.draft.bannerCrop = null;
      }
      renderBannerPreview("", false);
    });

    $("avatarDownload").addEventListener("click", function () {
      if (state.files.avatar) download(state.files.avatar, state.member.id + "-avatar." + (state.files.avatar.name.split(".").pop() || "jpg"));
    });

    $("bannerDownload").addEventListener("click", function () {
      if (state.files.banner) download(state.files.banner, state.member.id + "-banner." + (state.files.banner.name.split(".").pop() || "jpg"));
    });

    $("cropStage").addEventListener("pointerdown", function (event) {
      if (
        !cropSession ||
        !cropSession.selection ||
        !cropSession.stageWidth ||
        !cropSession.stageHeight
      ) return;
      const stage = $("cropStage");
      const stageRect = stage.getBoundingClientRect();
      const x = Math.min(cropSession.stageWidth, Math.max(0, event.clientX - stageRect.left));
      const y = Math.min(cropSession.stageHeight, Math.max(0, event.clientY - stageRect.top));
      const box = cropSession.selection;
      const bounds = {
        left: box.left * cropSession.stageWidth,
        top: box.top * cropSession.stageHeight,
        right: box.right * cropSession.stageWidth,
        bottom: box.bottom * cropSession.stageHeight
      };
      const handle = event.target.closest("[data-handle]");
      const isFullSelection = bounds.left <= 1 && bounds.top <= 1 &&
        bounds.right >= cropSession.stageWidth - 1 &&
        bounds.bottom >= cropSession.stageHeight - 1;
      const insideSelection = x >= bounds.left && x <= bounds.right &&
        y >= bounds.top && y <= bounds.bottom;
      const mode = handle
        ? "resize"
        : isFullSelection || !insideSelection
          ? "draw"
          : "move";
      event.preventDefault();
      cropSession.dragging = true;
      cropSession.pointerId = event.pointerId;
      cropSession.drag = {
        mode: mode,
        handle: handle ? handle.dataset.handle : "",
        pointerX: x,
        pointerY: y,
        bounds: bounds
      };
      if (mode === "draw") {
        cropSession.drag.bounds = { left: x, top: y, right: x, bottom: y };
        cropSession.selection = {
          left: x / cropSession.stageWidth,
          top: y / cropSession.stageHeight,
          right: x / cropSession.stageWidth,
          bottom: y / cropSession.stageHeight
        };
        renderCropSelection();
      }
      stage.setPointerCapture(event.pointerId);
    });

    $("cropStage").addEventListener("pointermove", function (event) {
      if (!cropSession || !cropSession.dragging || event.pointerId !== cropSession.pointerId) return;
      const stage = $("cropStage");
      const stageRect = stage.getBoundingClientRect();
      const x = Math.min(cropSession.stageWidth, Math.max(0, event.clientX - stageRect.left));
      const y = Math.min(cropSession.stageHeight, Math.max(0, event.clientY - stageRect.top));
      const drag = cropSession.drag;
      const bounds = Object.assign({}, drag.bounds);

      if (drag.mode === "draw") {
        bounds.left = Math.min(drag.pointerX, x);
        bounds.top = Math.min(drag.pointerY, y);
        bounds.right = Math.max(drag.pointerX, x);
        bounds.bottom = Math.max(drag.pointerY, y);
      } else if (drag.mode === "move") {
        const dx = x - drag.pointerX;
        const dy = y - drag.pointerY;
        const moveX = Math.min(
          cropSession.stageWidth - bounds.right,
          Math.max(-bounds.left, dx)
        );
        const moveY = Math.min(
          cropSession.stageHeight - bounds.bottom,
          Math.max(-bounds.top, dy)
        );
        bounds.left += moveX;
        bounds.right += moveX;
        bounds.top += moveY;
        bounds.bottom += moveY;
      } else {
        const handle = drag.handle;
        if (handle.indexOf("w") !== -1) bounds.left = Math.min(x, bounds.right - 12);
        if (handle.indexOf("e") !== -1) bounds.right = Math.max(x, bounds.left + 12);
        if (handle.indexOf("n") !== -1) bounds.top = Math.min(y, bounds.bottom - 12);
        if (handle.indexOf("s") !== -1) bounds.bottom = Math.max(y, bounds.top + 12);
        bounds.left = Math.max(0, bounds.left);
        bounds.top = Math.max(0, bounds.top);
        bounds.right = Math.min(cropSession.stageWidth, bounds.right);
        bounds.bottom = Math.min(cropSession.stageHeight, bounds.bottom);
      }

      cropSession.selection = {
        left: bounds.left / cropSession.stageWidth,
        top: bounds.top / cropSession.stageHeight,
        right: bounds.right / cropSession.stageWidth,
        bottom: bounds.bottom / cropSession.stageHeight
      };
      renderCropSelection();
    });

    ["pointerup", "pointercancel"].forEach(function (eventName) {
      $("cropStage").addEventListener(eventName, function (event) {
        if (!cropSession || event.pointerId !== cropSession.pointerId) return;
        const bounds = cropSession.selection;
        if (
          cropSession.drag.mode === "draw" &&
          ((bounds.right - bounds.left) * cropSession.stageWidth < 12 ||
            (bounds.bottom - bounds.top) * cropSession.stageHeight < 12)
        ) {
          cropSession.selection = { left: 0, top: 0, right: 1, bottom: 1 };
          renderCropSelection();
        }
        cropSession.dragging = false;
        cropSession.drag = null;
      });
    });

    $("cropApply").addEventListener("click", applyCrop);
    $("cropCancel").addEventListener("click", closeCrop);
    $("cropClose").addEventListener("click", closeCrop);
    document.addEventListener("keydown", function (event) {
      if (cropSession && event.key === "Escape") {
        event.preventDefault();
        closeCrop();
      }
    });
    window.addEventListener("resize", function () {
      if (cropSession && renderCropImage()) $("cropApply").disabled = false;
    });

    $("trackFile").addEventListener("change", function (event) {
      const files = Array.prototype.slice.call(event.target.files || []);
      let rejected = false;
      files.forEach(function (file) {
        if (file.size < MIN_AUDIO_BYTES) {
          rejected = true;
          return;
        }
        state.tracks.push({
          src: trackUrl(URL.createObjectURL(file)),
          url: "",
          title: file.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 40),
          artist: "",
          file: file
        });
      });
      renderTracks(state.tracks);
      event.target.value = "";
      if (rejected) {
        note("Hindi valid na kanta ang file na mas maliit sa 128 bytes.", "bad");
      }
    });

    $("fName").addEventListener("input", function () {
      renderEditorAvatar();
    });

    // remove buttons + add buttons
    document.addEventListener("click", function (event) {
      const del = event.target.closest(".row-del");
      if (del) {
        const row = del.closest("[data-row], [data-track]");
        if (!row) return;
        if (row.hasAttribute("data-track")) {
          state.tracks.splice(Number(row.dataset.track), 1);
          renderTracks(state.tracks);
        } else {
          row.remove();
        }
        return;
      }

      const add = event.target.closest("[data-add]");
      if (!add) return;
      const kind = add.dataset.add;
      if (kind === "stats") {
        $("statsRows").insertAdjacentHTML("beforeend", statsRowHtml());
      } else if (kind === "details") {
        $("detailRows").insertAdjacentHTML("beforeend", detailRowHtml());
      } else if (kind === "cards") {
        $("cardRows").insertAdjacentHTML("beforeend", cardRowHtml());
      } else if (kind === "socials") {
        $("socialRows").insertAdjacentHTML("beforeend", socialRowHtml());
      } else if (kind === "tracks") {
        state.tracks.push({ src: "", url: "", title: "", artist: "", file: null });
        renderTracks(state.tracks);
        const inputs = $("trackRows").querySelectorAll('[data-k="url"]');
        if (inputs.length) inputs[inputs.length - 1].focus();
      }
    });

    $("trackRows").addEventListener("input", function (event) {
      const row = event.target.closest("[data-track]");
      if (!row) return;
      const index = Number(row.dataset.track);
      const key = event.target.dataset.k;
      if (state.tracks[index] && key) state.tracks[index][key] = event.target.value;
    });
  }

  function statsRowHtml() {
    return (
      '<div class="row row-stat" data-row>' +
        '<input data-k="label" type="text" placeholder="Label">' +
        '<input data-k="value" type="text" placeholder="Value">' +
        '<select data-k="tone">' +
          optionList(TONES.map(function (t) { return t.value; }), "",
            TONES.map(function (t) { return t.label; })) +
        "</select>" +
        delButton() +
      "</div>"
    );
  }

  function detailRowHtml() {
    return (
      '<div class="row row-detail" data-row>' +
        '<input data-k="icon" type="text" class="narrow" value="▦" maxlength="2">' +
        '<input data-k="label" type="text" placeholder="Label">' +
        '<input data-k="value" type="text" placeholder="Value">' +
        delButton() +
      "</div>"
    );
  }

  function cardRowHtml() {
    return (
      '<div class="row row-card" data-row>' +
        '<input data-k="title" type="text" placeholder="Pamagat">' +
        '<input data-k="sub" type="text" placeholder="Detalye">' +
        delButton() +
      "</div>"
    );
  }

  function socialRowHtml() {
    return (
      '<div class="row row-social" data-row>' +
        '<input data-k="type" type="text" placeholder="Platform (Facebook, Twitch…)">' +
        '<input data-k="label" type="text" placeholder="Label">' +
        '<input data-k="href" type="text" placeholder="https://…">' +
        delButton() +
      "</div>"
    );
  }

  /* ------------------------------------------------------------------- boot */

  (async function boot() {
    state.apiUp = await API.available();
    const wanted = (new URLSearchParams(window.location.search).get("id") || "").toLowerCase();

    // no API: there is no server to check anything against, so the gate would
    // be theatre. Say so, and let the developer preview locally.
    if (!state.apiUp) {
      const discordBtn = $("gateDiscord");
      if (discordBtn) discordBtn.hidden = true;
      const note_ = document.querySelector(".gate-note");
      if (note_) {
        note_.textContent = state.localPreview
          ? "Walang server — preview mode ito at sa browser mo lang naka-save. " +
            "Ang totoong login at live na pag-save ay gumagana lang kapag naka-deploy sa Vercel."
          : "Hindi ma-check ang server kaya naka-lock ang editor. Subukan ulit mamaya o kontakin ang site admin.";
      }
      const title = document.querySelector(".editor-sub");
      if (title) title.textContent = state.localPreview
        ? "Pumili ng pangalan para i-preview ang editor."
        : "Hindi available ang editor.";
    }

    renderGate();
    bind();

    const switcher = $("adminSwitch");
    if (switcher) {
      switcher.addEventListener("change", async function () {
        const next = MEMBERS.find(function (m) { return m.id === switcher.value; });
        if (!next || !state.admin) return;
        state.member = next;
        await openEditor();
      });
    }

    if (state.apiUp) {
      const discordBtn = $("gateDiscord");
      if (discordBtn) discordBtn.hidden = false;

      const reason = new URLSearchParams(window.location.search).get("login");
      if (reason) {
        const messages = {
          off: "Hindi pa naka-setup ang Discord login. Pakisabi sa site admin.",
          denied: "Hindi ka pumayag sa Discord. Subukan ulit.",
          state: "Nag-expire ang login. Subukan ulit.",
          token: "Hindi nakausap ang Discord. Subukan ulit.",
          user: "Hindi nakausap ang Discord. Subukan ulit.",
          error: "May sumablay sa login. Subukan ulit.",
          guild: "Wala ka sa Discord server.",
          role: "Wala kang required na Discord role para makapag-edit."
        };
        $("gateError").textContent = messages[reason] || messages.error;
        $("gateError").hidden = false;
        window.history.replaceState(null, "", window.location.pathname);
      }
    }

    // already signed in from a previous visit: skip the gate
    if (state.apiUp) {
      const who = await API.whoami();
      const signedIn = who && who.id;
      state.admin = Boolean(who && who.admin);
      if (signedIn) {
        const targetId = state.admin
          ? (MEMBERS.some(function (m) { return m.id === wanted; }) ? wanted : MEMBERS[0].id)
          : signedIn;
        const member = MEMBERS.find(function (m) { return m.id === targetId; });
        if (member) {
          state.member = member;
          await openEditor();
          return;
        }
      }
    }

    // arriving from a profile page: preselect that member
    if (wanted) {
      const tile = $("gateGrid").querySelector('[data-id="' + wanted + '"]');
      if (tile) {
        tile.click();
      }
    }

    if (!state.apiUp && state.localPreview) {
      note(
        "Preview mode — text at larawan lang ang maisasave dito. " +
        "Para umandar ang upload ng kanta at maging live sa lahat, i-deploy sa Vercel.",
        "warn"
      );
    }
  })();
})();
