const BASE_URL = "https://phimapi.com";
const IMG_CDN = "https://phimimg.com";

function fixImg(url) {
  if (!url) return "";
  return url.startsWith("http") ? url : `${IMG_CDN}${url.replace(/^\/+/, "")}`;
}

export async function getHome() {
  const [latestRes, seriesRes, moviesRes] = await Promise.all([
    fetch(`${BASE_URL}/danh-sach/phim-moi-cap-nhat?page=1`),
    fetch(`${BASE_URL}/v1/api/danh-sach/phim-bo?limit=20`),
    fetch(`${BASE_URL}/v1/api/danh-sach/phim-le?limit=20`)
  ]);

  const latest = await latestRes.json();
  const series = await seriesRes.json();
  const movies = await moviesRes.json();

  const mapItem = (item) => ({
    title: item.name,
    url: `${BASE_URL}/phim/${item.slug}`,
    posterUrl: fixImg(item.poster_url || item.thumb_url)
  });

  return {
    "Phim Mới Cập Nhật": (latest.items || []).map(mapItem),
    "Phim Bộ": (series?.data?.items || []).map(mapItem),
    "Phim Lẻ": (movies?.data?.items || []).map(mapItem)
  };
}

export async function search(query) {
  const res = await fetch(`${BASE_URL}/v1/api/tim-kiem?keyword=${encodeURIComponent(query)}&limit=30`);
  const json = await res.json();
  const items = json?.data?.items || [];

  return items.map((item) => ({
    title: item.name,
    url: `${BASE_URL}/phim/${item.slug}`,
    posterUrl: fixImg(item.poster_url || item.thumb_url)
  }));
}

export async function load(url) {
  const res = await fetch(url);
  const json = await res.json();
  const movie = json.movie || {};
  const episodes = [];

  (json.episodes || []).forEach((server) => {
    (server.server_data || []).forEach((ep) => {
      if (ep.link_m3u8) {
        episodes.push({
          name: `${server.server_name} - ${ep.name}`,
          url: ep.link_m3u8
        });
      }
    });
  });

  return {
    title: movie.name || "Unknown",
    description: (movie.content || "").replace(/<[^>]*>?/gm, ""),
    posterUrl: fixImg(movie.poster_url || movie.thumb_url),
    episodes
  };
}

export async function loadStreams(streamUrl) {
  return [
    {
      name: "KKPhim HLS",
      url: streamUrl,
      quality: "Auto"
    }
  ];
}
