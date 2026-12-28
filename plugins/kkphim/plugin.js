(function() {
    const IMG_CDN = "https://phimimg.com";

    function fixImg(url) {
        if (!url) return "";
        return url.startsWith("http") ? url : `${IMG_CDN}/${url.replace(/^\/+/, "")}`;
    }

    async function getJson(url) {
        // SkyStream runtime has no browser fetch(); http_get resolves to {status, body(string)}
        const res = await http_get(url, {});
        const status = res.status || res.statusCode || 0;
        if (status < 200 || status >= 300) throw new Error(`HTTP ${status} for ${url}`);
        const body = res.body;
        return typeof body === 'string' ? JSON.parse(body) : body;
    }

    function mapItem(base, item, type) {
        return new MultimediaItem({
            title: item.name,
            url: `${base}/phim/${item.slug}`,
            posterUrl: fixImg(item.poster_url || item.thumb_url),
            type: type || (item.tmdb && item.tmdb.type === "series" ? "series" : "movie")
        });
    }

    async function getHome(cb) {
        try {
            const base = manifest.baseUrl;
            const [latest, series, movies] = await Promise.all([
                getJson(`${base}/danh-sach/phim-moi-cap-nhat?page=1`),
                getJson(`${base}/v1/api/danh-sach/phim-bo?limit=20`),
                getJson(`${base}/v1/api/danh-sach/phim-le?limit=20`)
            ]);

            cb({
                success: true,
                data: {
                    "Phim Mới Cập Nhật": (latest.items || []).map((i) => mapItem(base, i)),
                    "Phim Bộ": ((series.data || {}).items || []).map((i) => mapItem(base, i, "series")),
                    "Phim Lẻ": ((movies.data || {}).items || []).map((i) => mapItem(base, i, "movie"))
                }
            });
        } catch (e) {
            cb({ success: false, errorCode: "PARSE_ERROR", message: String((e && e.stack) || e) });
        }
    }

    async function search(query, cb) {
        try {
            const base = manifest.baseUrl;
            const json = await getJson(`${base}/v1/api/tim-kiem?keyword=${encodeURIComponent(query)}&limit=30`);
            const items = (json.data || {}).items || [];
            cb({ success: true, data: items.map((i) => mapItem(base, i)) });
        } catch (e) {
            cb({ success: false, errorCode: "SEARCH_ERROR", message: String((e && e.stack) || e) });
        }
    }

    async function load(url, cb) {
        try {
            const json = await getJson(url);
            const movie = json.movie || {};
            const episodes = [];

            (json.episodes || []).forEach((server) => {
                (server.server_data || []).forEach((ep) => {
                    if (ep.link_m3u8) {
                        episodes.push(new Episode({
                            name: `${server.server_name} - ${ep.name}`,
                            url: ep.link_m3u8,
                            season: 1,
                            episode: episodes.length + 1
                        }));
                    }
                });
            });

            cb({
                success: true,
                data: new MultimediaItem({
                    title: movie.name || "Unknown",
                    url: url,
                    posterUrl: fixImg(movie.poster_url || movie.thumb_url),
                    type: episodes.length > 1 ? "series" : "movie",
                    description: (movie.content || "").replace(/<[^>]*>?/gm, ""),
                    episodes: episodes
                })
            });
        } catch (e) {
            cb({ success: false, errorCode: "LOAD_ERROR", message: String((e && e.stack) || e) });
        }
    }

    async function loadStreams(url, cb) {
        // url is already a direct HLS master link produced by load()
        cb({
            success: true,
            data: [new StreamResult({ url: url, source: "KKPhim", quality: "Auto" })]
        });
    }

    globalThis.getHome = getHome;
    globalThis.search = search;
    globalThis.load = load;
    globalThis.loadStreams = loadStreams;
})();