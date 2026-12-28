const BASE_URL = "https://nguonc.com";

export async function getHome() {
  const [latestRes, seriesRes, moviesRes] = await Promise.all([
    fetch(`${BASE_URL}/api/films/phim-moi-cap-nhat?page=1`),
    fetch(`${BASE_URL}/api/films/danh-sach/phim-bo?page=1`),
    fetch(`${BASE_URL}/api/films/danh-sach/phim-le?page=1`)
  ]);

  const latest = await latestRes.json();
  const series = await seriesRes.json();
  const movies = await moviesRes.json();

  const mapItem = (item) => ({
    title: item.name,
    url: `${BASE_URL}/api/film/${item.slug}`,
    posterUrl: item.poster_url || item.thumb_url || ""
  });

  return {
    "Phim Mới Cập Nhật": (latest.items || []).map(mapItem),
    "Phim Bộ": (series.items || []).map(mapItem),
    "Phim Lẻ": (movies.items || []).map(mapItem)
  };
}

export async function search(query) {
  const res = await fetch(`${BASE_URL}/api/films/search?keyword=${encodeURIComponent(query)}`);
  const json = await res.json();

  return (json.items || []).map((item) => ({
    title: item.name,
    url: `${BASE_URL}/api/film/${item.slug}`,
    posterUrl: item.poster_url || item.thumb_url || ""
  }));
}

export async function load(url) {
  const res = await fetch(url);
  const json = await res.json();
  const movie = json.movie || {};
  const episodes = [];

  (movie.episodes || []).forEach((server) => {
    (server.items || []).forEach((ep) => {
      const targetUrl = ep.m3u8 || ep.embed;
      if (targetUrl) {
        episodes.push({
          name: `${server.server_name} - Tập ${ep.name}`,
          url: targetUrl
        });
      }
    });
  });

  return {
    title: movie.name || "Unknown",
    description: (movie.description || "").replace(/<[^>]*>?/gm, ""),
    posterUrl: movie.poster_url || movie.thumb_url || "",
    episodes
  };
}

export async function loadStreams(streamUrl) {
  return [
    {
      name: "NguonC Stream",
      url: streamUrl,
      quality: "Auto"
    }
  ];
}
