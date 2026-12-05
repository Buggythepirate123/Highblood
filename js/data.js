/* ============================================================================
   HIGHBLOOD — THE ONLY FILE YOU NEED TO EDIT
   ----------------------------------------------------------------------------
   Everything on both pages is generated from this file.

   TO ADD A MEMBER
     1. Copy any block inside MEMBERS.
     2. Give it a unique `id` (lowercase, no spaces) - that becomes the URL.
     3. Set `rank: "member"` so the profile appears in the Members grid.
     4. Drop a photo in images/ and set avatar: "images/juan.jpg".
        No photo? Leave avatar empty and the site draws initials for you.

   PER-MEMBER CUSTOMIZATION
     accent        "#e01e2f"        shared HIGHBLOOD theme color
     avatar        "images/me.jpg"  tile + hero photo
     banner        "images/me.gif"  animated gif or photo, full width
     bannerCaption "SHETT"          text under the banner
     quote         "..."            italic line under the name
     bio           "..."            paragraph under the quote
     tags          []               chips: check game pin star heart shield spark
     stats         []               four number cards (label / value / tone)
     details       { title, items } collapsible table of anything
     cards         { title, items } grid of favorites / games / interests
     socials       []               any platform label; known platforms get a matching icon
     tracks        []               own playlist, plays in the corner player

   MUSIC (each member can have their own)
     Dalawang paraan — file, o link. Pwede ring halo.

     tracks: [
       { src: "media/song1.mp3", title: "Stupid Love", artist: "Salbakuta" },
       { url: "https://youtu.be/dQw4w9WgXcQ", title: "Never Gonna", artist: "Rick" },
       { url: "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT", title: "Kanta" }
     ]

     url: YouTube, Spotify, o SoundCloud — sariling player nila ang lalabas.
     src: mp3/m4a/ogg na nasa media/.
     Empty tracks = no player.

   TO CHANGE THE SITE NAME / TAGLINE
     Edit SITE below. Nothing else needs to know.
   ========================================================================== */

const SITE = {
  name: "HIGHBLOOD",
  tagline: "Pamilyang May Bitaw",
  description: "Isang tahanan, isang pamilya. Dugo at bakal.",
  accent: "#e01e2f",
  founded: "2026",
  footer: "© 2026 HIGHBLOOD — pamilyang may bitaw."
};

/* Icons accepted in tags: check, game, pin, star, heart, shield, spark */
/* Social types can be custom; known platform names get matching icons. */

const createMember = function (id, name) {
  return {
    id: id,
    name: name,
    role: "Member",
    rank: "member",
    avatar: "",
    banner: "",
    bannerCaption: "",
    accent: "#e01e2f",
    quote: "",
    bio: "",
    tags: [{ icon: "shield", text: "HIGHBLOOD" }],
    stats: [],
    details: {
      title: "The Setup",
      items: [
        { icon: "▦", label: "Role", value: "Member" },
        { icon: "▣", label: "Status", value: "Active" }
      ]
    },
    cards: {
      title: "Favorites",
      items: []
    },
    socials: [],
    tracks: []
  };
};

const MEMBERS = [
      {
    "id": "teban",
    "name": "Teban",
    "role": "Member",
    "rank": "member",
    "avatar": "",
    "banner": "",
    "bannerCaption": "ULOL",
    "accent": "#e01e2f",
    "quote": "Teban",
    "bio": "Teban",
    "tags": [
      {
        "icon": "shield",
        "text": "HIGHBLOOD"
      }
    ],
    "stats": [
      {
        "label": "Hours",
        "value": "999",
        "tone": ""
      }
    ],
    "details": {
      "title": "The Setup",
      "items": [
        {
          "icon": "▦",
          "label": "Role",
          "value": "Member"
        },
        {
          "icon": "▣",
          "label": "Status",
          "value": "Active"
        }
      ]
    },
    "cards": {
      "title": "Favorites",
      "items": [
        {
          "title": "kumantot",
          "sub": "kumantot"
        }
      ]
    },
    "socials": [
      {
        "type": "facebook",
        "label": "Facebook",
        "href": "https://facebook.com/teban"
      },
      {
        "type": "facebook",
        "label": "",
        "href": ""
      }
    ],
    "tracks": []
  },

  {
    id: "lazy",
    name: "Lazy",
    role: "Member",
    rank: "member",
    avatar: "",
    banner: "",
    bannerCaption: "",
    accent: "#e01e2f",
    tags: [
      { icon: "shield", text: "HIGHBLOOD" }
    ],
    quote: "",
    bio: "",
    stats: [],
    details: {
      title: "The Setup",
      items: [
        { icon: "▦", label: "Role", value: "Member" },
        { icon: "▣", label: "Status", value: "Active" }
      ]
    },
    cards: {
      title: "Favorites",
      items: []
    },
    socials: [],
    tracks: []
  },

  {
    id: "tij",
    name: "Tij",
    role: "Member",
    rank: "member",
    avatar: "",
    banner: "",
    bannerCaption: "",
    accent: "#e01e2f",
    tags: [
      { icon: "shield", text: "HIGHBLOOD" }
    ],
    quote: "",
    bio: "",
    stats: [],
    details: {
      title: "The Setup",
      items: [
        { icon: "▦", label: "Role", value: "Member" },
        { icon: "▣", label: "Status", value: "Active" }
      ]
    },
    cards: {
      title: "Favorites",
      items: []
    },
    socials: [],
    tracks: []
  },

  {
    id: "ube",
    name: "Ube",
    role: "Member",
    rank: "member",
    avatar: "",
    banner: "",
    bannerCaption: "",
    accent: "#e01e2f",
    tags: [
      { icon: "shield", text: "HIGHBLOOD" }
    ],
    quote: "",
    bio: "",
    stats: [],
    details: {
      title: "The Setup",
      items: [
        { icon: "▦", label: "Role", value: "Member" },
        { icon: "▣", label: "Status", value: "Active" }
      ]
    },
    cards: {
      title: "Favorites",
      items: []
    },
    socials: [],
    tracks: []
  },
  createMember("ali", "Ali"),
  createMember("baldo", "Baldo"),
  createMember("caji", "Caji"),
  createMember("doss", "Doss"),
  createMember("inigo", "Iñigo"),
  createMember("james", "James"),
  createMember("jay", "Jay"),
  createMember("jeya", "Jeya"),
  createMember("pavonis", "Pavonis"),
  createMember("pavz", "Pavz"),
  createMember("seyno", "Seyno"),
  createMember("sef", "Sef"),
  createMember("wey", "Wey"),
  createMember("luciano", "Luciano")
];

MEMBERS.sort(function (a, b) {
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
});
