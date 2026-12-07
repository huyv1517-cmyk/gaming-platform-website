/* ============================================================
   DỮ LIỆU GAME — dùng chung cho trang Thư viện (games.html) và
   trang Chi tiết (game-detail.html). 10 game dùng lại đúng 10 ảnh
   sẵn có của trang chủ: 4 ảnh Trending (trend-*.jpg) và 6 ảnh
   Projects (project-*.jpg) — không thêm ảnh ngoài mới.
   Mỗi game: id (slug không dấu), title, genre, img, followers,
   rating (3.5–5.0), year (2019–2026), desc (mô tả tiếng Anh).
   ============================================================ */
var GAMES = [
  {
    id: "neon-vanguard",
    title: "Neon Vanguard",
    genre: "Action",
    img: "../assets/img/trend-1.jpg",
    followers: 41200,
    rating: 4.6,
    year: 2024,
    desc: "A fast-paced action adventure set in a neon-drenched metropolis, where every rooftop chase and street duel pushes your reflexes to the limit."
  },
  {
    id: "strike-protocol",
    title: "Strike Protocol",
    genre: "Shooter",
    img: "../assets/img/trend-2.jpg",
    followers: 38500,
    rating: 4.4,
    year: 2023,
    desc: "A tactical first-person shooter built around tight squad play, destructible cover and ranked seasons that reward smart positioning over raw aim."
  },
  {
    id: "circuit-rush",
    title: "Circuit Rush",
    genre: "Racing",
    img: "../assets/img/trend-3.jpg",
    followers: 27100,
    rating: 4.2,
    year: 2022,
    desc: "Arcade racing at full throttle: drift through glowing city circuits, chain nitro boosts and outrun rivals in split-second photo finishes."
  },
  {
    id: "titan-forge",
    title: "Titan Forge",
    genre: "Strategy",
    img: "../assets/img/trend-4.jpg",
    followers: 19800,
    rating: 4.5,
    year: 2021,
    desc: "Build colossal war machines piece by piece, then command them in deep turn-based battles where every forged plate and power core counts."
  },
  {
    id: "arcade-odyssey",
    title: "Arcade Odyssey",
    genre: "Adventure",
    img: "../assets/img/project-1.jpg",
    followers: 15400,
    rating: 4.3,
    year: 2020,
    desc: "A nostalgic journey through a living arcade world, blending exploration, light puzzles and a soundtrack that evolves with every level you clear."
  },
  {
    id: "shadow-circuit",
    title: "Shadow Circuit",
    genre: "Racing",
    img: "../assets/img/project-2.jpg",
    followers: 22900,
    rating: 3.9,
    year: 2019,
    desc: "Midnight street racing with a pro headset community: tune your ride, join night leagues and climb the underground ladder one race at a time."
  },
  {
    id: "mech-arena-x",
    title: "Mech Arena X",
    genre: "Action",
    img: "../assets/img/project-3.jpg",
    followers: 33700,
    rating: 4.7,
    year: 2025,
    desc: "Pilot a fully customisable mech in neon arena combat, swapping weapons and cores between rounds to counter every opponent's build."
  },
  {
    id: "kingdom-tactics",
    title: "Kingdom Tactics",
    genre: "Strategy",
    img: "../assets/img/project-4.jpg",
    followers: 17600,
    rating: 4.1,
    year: 2020,
    desc: "A cosy-but-deep tactics game of banners and border wars, played from your living-room screen with friends in couch co-op campaigns."
  },
  {
    id: "pixel-carnival",
    title: "Pixel Carnival",
    genre: "Adventure",
    img: "../assets/img/project-5.jpg",
    followers: 12300,
    rating: 3.8,
    year: 2019,
    desc: "A colourful carnival of mini-games and hidden secrets, where every booth hides a challenge and every prize unlocks a new corner of the fair."
  },
  {
    id: "crimson-arcade",
    title: "Crimson Arcade",
    genre: "RPG",
    img: "../assets/img/project-6.jpg",
    followers: 26400,
    rating: 4.8,
    year: 2026,
    desc: "Our newest role-playing epic: a crimson-lit arcade dimension where your choices reshape the guild, the city and the final boss itself."
  }
];
