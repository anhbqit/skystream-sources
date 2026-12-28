(function() {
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
            url: `${base}/api/film/${item.slug}`,
            posterUrl: item.poster_url || item.thumb_url || "",
            type: type || (item.total_episodes > 1 ? "series" : "movie")
        });
    }

    async function getHome(cb) {
        try {
            const base = manifest.baseUrl;
            const [latest, series, movies] = await Promise.all([
                getJson(`${base}/api/films/phim-moi-cap-nhat?page=1`),
                getJson(`${base}/api/films/danh-sach/phim-bo?page=1`),
                getJson(`${base}/api/films/danh-sach/phim-le?page=1`)
            ]);

            cb({
                success: true,
                data: {
                    "Phim Mới Cập Nhật": (latest.items || []).map((i) => mapItem(base, i)),
                    "Phim Bộ": (series.items || []).map((i) => mapItem(base, i, "series")),
                    "Phim Lẻ": (movies.items || []).map((i) => mapItem(base, i, "movie"))
                }
            });
        } catch (e) {
            cb({ success: false, errorCode: "PARSE_ERROR", message: String((e && e.stack) || e) });
        }
    }

    async function search(query, cb) {
        try {
            const base = manifest.baseUrl;
            const json = await getJson(`${base}/api/films/search?keyword=${encodeURIComponent(query)}`);
            cb({ success: true, data: (json.items || []).map((i) => mapItem(base, i)) });
        } catch (e) {
            cb({ success: false, errorCode: "SEARCH_ERROR", message: String((e && e.stack) || e) });
        }
    }

    async function load(url, cb) {
        try {
            const json = await getJson(url);
            const movie = json.movie || {};
            const episodes = [];

            (movie.episodes || []).forEach((server) => {
                (server.items || []).forEach((ep) => {
                    const target = ep.m3u8 || ep.embed;
                    if (target) {
                        episodes.push(new Episode({
                            name: `${server.server_name} - Tập ${ep.name}`,
                            url: target,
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
                    posterUrl: movie.poster_url || movie.thumb_url || "",
                    type: (movie.total_episodes || 0) > 1 ? "series" : "movie",
                    description: (movie.description || "").replace(/<[^>]*>?/gm, ""),
                    episodes: episodes
                })
            });
        } catch (e) {
            cb({ success: false, errorCode: "LOAD_ERROR", message: String((e && e.stack) || e) });
        }
    }

    async function loadStreams(url, cb) {
        // NguonC resolves every episode to a DRM-sealed streamc.xyz embed: the HLS
        // playlist is AES-GCM encrypted and decrypted only by their in-browser
        // player, and the server rejects external clients (wrong_origin /
        // player_update_required). No direct m3u8 exists, so playback is not
        // possible from this source. Fail clearly instead of handing the player an
        // unplayable HTML page.
        cb({
            success: false,
            errorCode: "NO_PLAYABLE_STREAM",
            message: "NguonC episodes are DRM-encrypted streamc.xyz embeds with no direct stream; playback is unavailable from this source. Use KKPhim for playback."
        });
    }

    globalThis.getHome = getHome;
    globalThis.search = search;
    globalThis.load = load;
    globalThis.loadStreams = loadStreams;
})();