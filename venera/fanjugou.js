/**
 * 番番狗漫画源 for Venera
 * API structure reverse-engineered from the user's HAR capture.
 * Public API requests only; no cookies, login tokens, or access-control bypass.
 */

class FanjugouSource extends ComicSource {
    name = "番番狗"
    key = "fanjugou"
    version = "1.0.0"
    minAppVersion = "1.6.0"
    url = "https://raw.githubusercontent.com/chenzheng942/fanjugou-rss/main/venera/fanjugou.js"

    apiOrigins = [
        "https://hk.macapi1.com",
        "https://hk.macapi1.top",
        "https://hk.macapi2.com",
        "https://hk.macapi2.top",
        "https://hk.macapi3.com",
        "https://hk.macapi3.top"
    ]

    imageOrigin = "https://eh.155p2025.net"
    siteOrigin = "https://ios.fanjugou1224.top"

    buildQuery(params) {
        const parts = []
        for (const key of Object.keys(params || {})) {
            const value = params[key]
            if (value === null || value === undefined || value === "") continue
            if (Array.isArray(value)) {
                for (const item of value) {
                    parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(item)))
                }
            } else {
                parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)))
            }
        }
        return parts.length ? "?" + parts.join("&") : ""
    }

    async requestJson(path, params = {}) {
        const query = this.buildQuery(params)
        let lastError = null
        for (const origin of this.apiOrigins) {
            try {
                const response = await Network.get(
                    origin + "/ehentai" + path + query,
                    { "accept": "application/json" }
                )
                if (response.status !== 200) {
                    lastError = "HTTP " + response.status + " from " + origin
                    continue
                }
                const data = JSON.parse(response.body)
                if (data && data.code && data.code >= 400) {
                    lastError = data.message || ("API error " + data.code)
                    continue
                }
                return data
            } catch (error) {
                lastError = String(error)
            }
        }
        throw "番番狗接口暂时不可用：" + (lastError || "所有线路均请求失败")
    }

    async getGallery(id) {
        return await this.requestJson("/galleries/" + encodeURIComponent(id))
    }

    imageUrl(galleryId, page) {
        return this.imageOrigin + "/ehentai/gallery/" +
            encodeURIComponent(String(galleryId)) + "/res/" + page + ".webp"
    }

    coverUrl(galleryId) {
        return this.imageOrigin + "/ehentai/gallery/" +
            encodeURIComponent(String(galleryId)) + "/cover.webp"
    }

    flattenTags(tags) {
        if (!tags || typeof tags !== "object") return []
        const result = []
        for (const namespace of Object.keys(tags)) {
            const values = tags[namespace]
            if (!Array.isArray(values)) continue
            for (const value of values) result.push(namespace + ":" + value)
        }
        return result
    }

    parseComic(item) {
        const galleryId = item.gallery_id
        const title = item.cn_title || item.title || item.jp_title || "未命名漫画"
        const description = item.cn_description ||
            [item.language || "", item.page_count ? (item.page_count + "页") : ""]
                .filter(Boolean).join(" · ")
        return new Comic({
            id: item._id,
            title: title,
            subtitle: item.uploader || "",
            cover: galleryId ? this.coverUrl(galleryId) : (item.cover_url || ""),
            tags: this.flattenTags(item.tags),
            description: description,
            maxPage: item.page_count || 0,
            language: item.language || "",
            stars: typeof item.rating === "number" ? item.rating : null
        })
    }

    async loadList(params) {
        const data = await this.requestJson("/galleries", params)
        const items = Array.isArray(data.items) ? data.items : []
        const pageSize = Number(data.page_size || params.page_size || 25)
        const total = Number(data.total || 0)
        return {
            comics: items.map(item => this.parseComic(item)),
            maxPage: pageSize > 0 ? Math.ceil(total / pageSize) : 1
        }
    }

    explore = [
        {
            title: "最新漫画",
            type: "multiPageComicList",
            load: async (page) => await this.loadList({
                page: page || 1, page_size: 25, sort: "latest"
            })
        },
        {
            title: "高评分",
            type: "multiPageComicList",
            load: async (page) => await this.loadList({
                page: page || 1, page_size: 25, sort: "rating", time_range: "30d"
            })
        },
        {
            title: "本周热门",
            type: "multiPageComicList",
            load: async (page) => await this.loadList({
                page: page || 1, page_size: 25, sort: "favorites", time_range: "7d"
            })
        }
    ]

    category = {
        title: "分类",
        parts: [
            {
                name: "漫画分类",
                type: "fixed",
                categories: [
                    { label: "同人志", target: { page: "category", attributes: { category: "Doujinshi" } } },
                    { label: "漫画", target: { page: "category", attributes: { category: "Manga" } } },
                    { label: "画师CG", target: { page: "category", attributes: { category: "Artist CG" } } },
                    { label: "游戏CG", target: { page: "category", attributes: { category: "Game CG" } } },
                    { label: "图集", target: { page: "category", attributes: { category: "Image Set" } } },
                    { label: "Cosplay", target: { page: "category", attributes: { category: "Cosplay" } } },
                    { label: "亚洲写真", target: { page: "category", attributes: { category: "Asian Porn" } } },
                    { label: "其他", target: { page: "category", attributes: { category: "Misc" } } }
                ]
            }
        ],
        enableRankingPage: false
    }

    categoryComics = {
        load: async (category, param, options, page) => {
            return await this.loadList({
                page: page || 1,
                page_size: 25,
                category: category,
                sort: options && options[0] ? options[0] : "latest"
            })
        },
        optionList: [
            {
                label: "排序",
                options: ["latest-最新", "rating-评分", "favorites-收藏数"],
                default: "latest"
            }
        ]
    }

    search = {
        load: async (keyword, options, page) => {
            return await this.loadList({
                q: keyword,
                page: page || 1,
                page_size: 25,
                sort: options && options[0] ? options[0] : "latest"
            })
        },
        optionList: [
            {
                label: "排序",
                options: ["latest-最新", "rating-评分", "favorites-收藏数"],
                default: "latest"
            }
        ],
        enableTagsSuggestions: false
    }

    comic = {
        loadInfo: async (id) => {
            const data = await this.getGallery(id)
            const title = data.cn_title || data.title || data.jp_title || "未命名漫画"
            const galleryId = data.gallery_id
            const pageCount = Number(data.page_count || 0)
            const chapterTitle = pageCount > 0 ? ("正文（" + pageCount + "页）") : "正文"
            return new ComicDetails({
                title: title,
                subtitle: data.uploader || "",
                cover: galleryId ? this.coverUrl(galleryId) : (data.cover_url || ""),
                description: data.cn_description ||
                    [data.language || "", pageCount ? (pageCount + "页") : ""]
                        .filter(Boolean).join(" · "),
                tags: data.tags || {},
                chapters: { "0": chapterTitle },
                isFavorite: false,
                subId: String(galleryId || ""),
                thumbnails: null,
                uploader: data.uploader || "",
                uploadTime: data.posted_at || "",
                stars: typeof data.rating === "number" ? data.rating : null,
                maxPage: 1,
                url: this.siteOrigin + "/gallery/" + encodeURIComponent(id)
            })
        },

        loadThumbnails: async (id, next) => {
            const data = await this.getGallery(id)
            const galleryId = data.gallery_id
            const count = Number(data.page_count || 0)
            const start = Math.max(1, Number(next || 1))
            const end = Math.min(count, start + 29)
            const thumbnails = []
            for (let page = start; page <= end; page++) {
                thumbnails.push(this.imageUrl(galleryId, page))
            }
            return {
                thumbnails: thumbnails,
                next: end < count ? String(end + 1) : null
            }
        },

        loadEp: async (comicId, epId) => {
            const data = await this.getGallery(comicId)
            const galleryId = data.gallery_id
            const pageCount = Number(data.page_count || 0)
            const sizes = await this.requestJson(
                "/galleries/" + encodeURIComponent(comicId) + "/image_sizes"
            )
            const missing = new Set(Array.isArray(sizes.missing_pages) ? sizes.missing_pages.map(Number) : [])
            const images = []
            for (let page = 1; page <= pageCount; page++) {
                if (!missing.has(page)) images.push(this.imageUrl(galleryId, page))
            }
            return { images: images }
        },

        onImageLoad: (url, comicId, epId) => ({
            headers: { "referer": "https://ios.fanjugou1224.top/" }
        }),

        onThumbnailLoad: (url) => ({
            headers: { "referer": "https://ios.fanjugou1224.top/" }
        }),

        idMatch: "[a-fA-F0-9]{24}",

        link: {
            domains: ["ios.fanjugou1224.top"],
            linkToId: (url) => {
                const match = url.match(/\/gallery\/([a-fA-F0-9]{24})/)
                return match ? match[1] : null
            }
        }
    }
}

new FanjugouSource()
