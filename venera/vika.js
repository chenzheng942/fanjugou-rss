/**
 * VikACG 漫画源 for Venera
 * API paths and response fields are based on the user's HAR capture.
 * Uses public site endpoints only; no account cookies or login credentials.
 */

class VikACGSource extends ComicSource {
    name = "维咔 VikACG"
    key = "vikacg"
    version = "1.0.1"
    minAppVersion = "1.6.0"
    url = "https://raw.githubusercontent.com/chenzheng942/fanjugou-rss/main/venera/vika.js"

    siteOrigin = "https://www.vikacg.com"
    apiOrigin = "https://www.vikacg.com/api/vikacg/v1"

    headers = {
        "accept": "application/json, text/plain, */*",
        "content-type": "application/json",
        "origin": "https://www.vikacg.com",
        "referer": "https://www.vikacg.com/comic",
        "x-client-name": "VikACG Moonlight",
        "x-client-code": "A50A5C48-16E4-4BD4-9C14-E162025FA496",
        "x-device-code": "bb901c5a8c98d1c4b68d867df877edcc"
    }

    async postJson(endpoint, payload) {
        const response = await Network.post(
            this.apiOrigin + "/" + endpoint,
            this.headers,
            JSON.stringify(payload || {})
        )
        if (response.status !== 200) {
            throw "维咔接口请求失败，HTTP " + response.status + (response.body ? "：" + String(response.body).slice(0, 300) : "")
        }
        let json
        try {
            json = JSON.parse(response.body)
        } catch (e) {
            throw "维咔接口返回了无法解析的数据"
        }
        if (!json || json.status !== "success" || !json.data) {
            throw (json && (json.message || json.statusMessage)) || "维咔接口返回异常"
        }
        return json.data
    }

    parseComic(item) {
        const tags = Array.isArray(item.tags)
            ? item.tags.map(tag => tag && tag.name).filter(Boolean)
            : []
        const author = item.meta_author && item.meta_author.name ? item.meta_author.name : ""
        const uploader = item.user && item.user.name ? item.user.name : ""
        return new Comic({
            id: String(item.id),
            title: item.title || "未命名漫画",
            subtitle: [author, uploader].filter(Boolean).join(" · "),
            cover: item.thumb || "",
            tags: tags,
            description: [
                item.description || "",
                item.rating ? String(item.rating).toUpperCase() : "",
                item.locale || ""
            ].filter(Boolean).join(" · ")
        })
    }

    async loadList(payload) {
        const data = await this.postJson("getComics", {
            order: "updated_at",
            sort: "desc",
            status: null,
            search: payload.search || null,
            page_count: 24,
            paged: payload.page || 1,
            tag: null,
            rating: payload.rating || null,
            is_ai_generated: null,
            user_id: null,
            locale: payload.locale || null,
            meta_author: null,
            meta_translation_group: null,
            namespace_id: null,
            query_group_id: null
        })
        const list = Array.isArray(data.list) ? data.list : []
        return {
            comics: list.map(item => this.parseComic(item)),
            maxPage: Number(data.pages || 1)
        }
    }

    explore = [
        {
            title: "最近更新",
            type: "multiPageComicList",
            load: async (page) => await this.loadList({ page: page || 1 })
        }
    ]

    category = {
        title: "分类",
        parts: [
            {
                name: "语言与内容分级",
                type: "fixed",
                categories: [
                    { label: "全部漫画", target: { page: "category", attributes: { category: "all", param: null } } },
                    { label: "中文漫画", target: { page: "category", attributes: { category: "locale", param: "zh-SG" } } },
                    { label: "日文漫画", target: { page: "category", attributes: { category: "locale", param: "ja-JP" } } },
                    { label: "R18", target: { page: "category", attributes: { category: "rating", param: "r18" } } }
                ]
            }
        ],
        enableRankingPage: false
    }

    categoryComics = {
        load: async (category, param, options, page) => {
            const payload = { page: page || 1 }
            if (category === "locale") payload.locale = param
            if (category === "rating") payload.rating = param
            return await this.loadList(payload)
        }
    }

    search = {
        load: async (keyword, options, page) => await this.loadList({
            page: page || 1,
            search: keyword
        }),
        enableTagsSuggestions: false
    }

    comic = {
        loadInfo: async (id) => {
            const data = await this.postJson("getComic", { id: Number(id) })
            const children = Array.isArray(data.children) ? data.children : []
            const chapters = {}
            for (const child of children) {
                if (child && child.id && child.status !== "deleted") {
                    chapters[String(child.id)] = child.name || "正文"
                }
            }
            if (Object.keys(chapters).length === 0) throw "这部漫画暂时没有可读取的章节"
            const tags = Array.isArray(data.tags)
                ? data.tags.map(tag => tag && tag.name).filter(Boolean)
                : []
            const author = data.meta_author && data.meta_author.name ? data.meta_author.name : ""
            const uploader = data.user && data.user.name ? data.user.name : ""
            return new ComicDetails({
                title: data.title || "未命名漫画",
                subtitle: [author, uploader].filter(Boolean).join(" · "),
                cover: data.thumb || "",
                description: data.description || "",
                tags: tags,
                chapters: chapters,
                isFavorite: false,
                subId: String(data.namespace_id || ""),
                thumbnails: null,
                url: this.siteOrigin + "/comic/" + encodeURIComponent(String(data.id))
            })
        },

        loadThumbnails: async (id, next) => {
            const detail = await this.postJson("getComic", { id: Number(id) })
            const children = Array.isArray(detail.children) ? detail.children : []
            const selected = children.find(child => child && child.status !== "deleted")
            if (!selected) return { thumbnails: [], next: null }
            const pageData = await this.postJson("getComicPage", { id: String(selected.id) })
            const contents = Array.isArray(pageData.contents) ? pageData.contents : []
            const images = contents
                .filter(item => item && item.type === "storage" && item.detail && item.detail.url)
                .map(item => item.detail.url)
            return { thumbnails: images, next: null }
        },

        loadEp: async (comicId, epId) => {
            let chapterId = epId
            if (!chapterId) {
                const detail = await this.postJson("getComic", { id: Number(comicId) })
                const children = Array.isArray(detail.children) ? detail.children : []
                const first = children.find(child => child && child.status !== "deleted")
                if (!first) throw "没有找到可读取的章节"
                chapterId = first.id
            }
            const pageData = await this.postJson("getComicPage", { id: String(chapterId) })
            const contents = Array.isArray(pageData.contents) ? pageData.contents : []
            const images = contents
                .filter(item => item && item.type === "storage" && item.detail && item.detail.url)
                .map(item => item.detail.url)
            if (images.length === 0) throw "章节没有返回可读取的图片"
            return { images: images }
        },

        onImageLoad: (url, comicId, epId) => ({
            headers: { "referer": "https://www.vikacg.com/" }
        }),
        onThumbnailLoad: (url) => ({
            headers: { "referer": "https://www.vikacg.com/" }
        }),
        idMatch: "\\d+",
        link: {
            domains: ["www.vikacg.com", "vikacg.com"],
            linkToId: (url) => {
                const match = url.match(/\/comic\/(\d+)/)
                return match ? match[1] : null
            }
        }
    }
}

new VikACGSource()
