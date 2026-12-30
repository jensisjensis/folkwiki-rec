<template>
    <div>
        <v-container class="viewContainerWrapper">
            <h1 class="my-2">
                Results
            </h1>

            <template v-if="lastResults.length">
                <v-list class="resultsTable">
                    <ResultRow
                        v-for="(result, index) in displayedResults"
                        :key="getResultKey(result, `local-${index}`)"
                        :setting="result.setting || {}"
                        :display-name="getDisplayName(result)"
                        :aliases="getAliases(result)"
                        :setting-i-d="getFolkwikiSettingID(result)"
                        :score="typeof result.score === 'number' ? result.score : null"
                        :result-url="getFolkwikiResultUrl(result)"
                        source="folkwiki"
                    />
                </v-list>
            </template>

            <p
                v-else-if="lastSearchType === 'name' && lastNameQuery"
                class="no-local-results"
            >
                No local name matches found for "{{ lastNameQuery }}".
            </p>

            <template v-else-if="hasContour">
                <div class="contour-debug">
                    <strong>Contour (Debug):</strong>
                    <pre>{{ lastContour }}</pre>
                </div>

                <p>
                    No local matches found. Additional sources are still
                    being checked.
                </p>
            </template>

            <p v-else>
                Record audio to search the melody database.
            </p>

            <section
                v-for="source in visibleExternalSources"
                :key="source.key"
                class="external-results"
            >
                <h2 class="my-2">
                    Additional matches from
                    <span class="external-source-name">
                        {{ source.label }}
                    </span>
                </h2>

                <p
                    v-if="source.error"
                    class="external-error"
                >
                    {{ source.error }}
                </p>

                <v-list
                    v-if="source.results.length"
                    class="resultsTable"
                >
                    <ResultRow
                        v-for="(result, index) in (
                            lastSearchType === 'name'
                                ? source.results
                                : source.results.slice(0, 3)
                        )"
                        :key="getResultKey(result, `${source.key}-${index}`)"
                        :setting="getDisplaySetting(source.key, result)"
                        :display-name="getDisplayName(result)"
                        :aliases="getAliases(result)"
                        :setting-i-d="getDisplaySettingID(source.key, result)"
                        :score="typeof result.score === 'number' ? result.score : null"
                        :result-url="getExternalUrl(source.key, result)"
                        :source="source.key"
                    />
                </v-list>
            </section>
        </v-container>

        <iframe
            v-if="!isEmbedded"
            ref="transposerFrame"
            title="Abctransposer search"
            src="https://www.abctransposer.de/mic.html"
            class="hidden-search-frame"
            tabindex="-1"
            aria-hidden="true"
        />

        <iframe
            v-if="!isEmbedded"
            ref="spillefolkFrame"
            title="Spillefolk search"
            src="https://jensisjensis.github.io/spillefolk-rec/"
            class="hidden-search-frame"
            tabindex="-1"
            aria-hidden="true"
        />

        <iframe
            v-if="!isEmbedded"
            ref="akkerboomFrame"
            title="Akkerboom search"
            src="https://jensisjensis.github.io/akkerboom-rec/"
            class="hidden-search-frame"
            tabindex="-1"
            aria-hidden="true"
        />
    </div>
</template>

<script>
import ResultRow from '@/components/ResultRow';
import store from '@/services/store';

const TRANSPOSER_ORIGIN = 'https://www.abctransposer.de';
const GITHUB_PAGES_ORIGIN = 'https://jensisjensis.github.io';
const FOLKWIKI_TUNE_BASE = 'http://www.folkwiki.se/Musik/';
const SPILLEFOLK_TUNE_URL =
    'https://www.spillefolk.dk/nodesamling/visnode.php';

export default {
    name: 'SearchesView',

    components: {
        ResultRow,
    },

    data() {
        return {
            lastResults: Array.isArray(store.state.lastResults)
                ? store.state.lastResults
                : [],
            lastContour: store.state.lastContour,
            lastSearchType: store.state.lastSearchType || '',
            lastNameQuery: typeof store.state.lastNameQuery === 'string'
                ? store.state.lastNameQuery
                : '',

            isEmbedded: window.parent !== window,

            externalResults: [],
            externalSearchError: '',
            transposerReady: false,
            transposerRequestId: null,
            transposerNameRequestId: null,
            folkwikiResultsReady: false,

            spillefolkResults: [],
            spillefolkSearchError: '',
            spillefolkReady: false,
            spillefolkRequestId: null,
            spillefolkNameRequestId: null,

            akkerboomResults: [],
            akkerboomSearchError: '',
            akkerboomReady: false,
            akkerboomRequestId: null,
            akkerboomNameRequestId: null,
        };
    },

    computed: {
        displayedResults() {
            return this.lastSearchType === 'name'
                ? this.lastResults
                : this.lastResults.slice(0, 3);
        },

        hasContour() {
            return typeof this.lastContour === 'string' &&
                Boolean(this.lastContour.trim());
        },

        externalSources() {
            return [
                {
                    key: 'abctransposer',
                    label: 'Abctransposer',
                    results: this.externalResults,
                    error: this.externalSearchError,
                },
                {
                    key: 'spillefolk',
                    label: 'Spillefolk',
                    results: this.spillefolkResults,
                    error: this.spillefolkSearchError,
                },
                {
                    key: 'akkerboom',
                    label: 'Akkerboom Spelmanslag',
                    results: this.akkerboomResults,
                    error: this.akkerboomSearchError,
                },
            ];
        },

        visibleExternalSources() {
            return this.externalSources.filter(source =>
                source.results.length || source.error,
            );
        },
    },

    watch: {
        lastResults: {
            deep: true,
            handler() {
                if (this.folkwikiResultsReady) {
                    this.sendFolkwikiResultsToIframe();
                }

                this.sendFolkwikiResultsToParent();
            },
        },
    },

    created() {
        window.addEventListener(
            'message',
            this.handleTransposerMessage,
        );

        window.addEventListener(
            'message',
            this.handleSpillefolkMessage,
        );

        window.addEventListener(
            'message',
            this.handleAkkerboomMessage,
        );
    },

    mounted() {
        this.sendFolkwikiResultsToParent();
        this.startExternalSearches();
    },

    beforeDestroy() {
        window.removeEventListener(
            'message',
            this.handleTransposerMessage,
        );

        window.removeEventListener(
            'message',
            this.handleSpillefolkMessage,
        );

        window.removeEventListener(
            'message',
            this.handleAkkerboomMessage,
        );
    },

    methods: {
        startExternalSearches() {
            if (this.isEmbedded) {
                return;
            }

            if (
                this.lastSearchType === 'name' &&
                this.lastNameQuery.trim()
            ) {
                this.sendNameSearchToTransposer();
                this.sendNameSearchToSpillefolk();
                this.sendNameSearchToAkkerboom();
                return;
            }

            if (this.hasContour) {
                this.sendContourToIframe();
                this.sendContourToSpillefolk();
                this.sendContourToAkkerboom();
            }
        },

        getFolkwikiSettingID(result) {
            if (!result || typeof result !== 'object') {
                return null;
            }

            const setting = result.setting || {};

            // Im Folkwiki-JSON liegt die numerische Seiten-ID im Setting.
            // Ein Treffer kann zusätzlich eine äußere setting_id besitzen,
            // die nur den internen Map-Schlüssel (Slug) bezeichnet.
            // Deshalb zuerst die ID aus dem Setting prüfen.
            const candidates = [
                setting.setting_id,
                setting.settingID,
                result.setting_id,
                result.settingID,
            ];

            for (const candidate of candidates) {
                if (
                    typeof candidate !== 'string' &&
                    typeof candidate !== 'number'
                ) {
                    continue;
                }

                const settingID = String(candidate).trim();

                if (/^\d+$/.test(settingID)) {
                    return settingID;
                }
            }

            // tune_id ist ein Slug und keine Folkwiki-Seiten-ID.
            return null;
        },

        getFolkwikiUrlFromID(settingID) {
            if (
                typeof settingID !== 'string' &&
                typeof settingID !== 'number'
            ) {
                return null;
            }

            const id = String(settingID).trim();

            if (!/^\d+$/.test(id)) {
                return null;
            }

            return `${FOLKWIKI_TUNE_BASE}${encodeURIComponent(id)}`;
        },

        getFolkwikiResultUrl(result) {
            // Lokale Folkwiki-Links ausschließlich aus der numerischen
            // setting_id erzeugen, nicht aus tune_id oder tunebook/index.
            const url = this.getFolkwikiUrlFromID(
                this.getFolkwikiSettingID(result),
            );

            // Ohne numerische ID wenigstens den Basislink zurückgeben.
            return url || FOLKWIKI_TUNE_BASE;
        },

        getSettingID(result) {
            if (!result || typeof result !== 'object') {
                return null;
            }

            const candidates = [
                result.setting_id,
                result.settingID,
                result.setting && result.setting.setting_id,
                result.setting && result.setting.settingID,
                result.setting && result.setting.tune_id,
            ];

            const rawID = candidates.find(value =>
                value !== undefined &&
                value !== null &&
                String(value).trim(),
            );

            return rawID !== undefined ? String(rawID).trim() : null;
        },

        getResultKey(result, fallback) {
            const settingID = this.getSettingID(result);

            return settingID
                ? `${settingID}-${fallback}`
                : fallback;
        },

        getDisplayName(result) {
            if (!result || typeof result !== 'object') {
                return typeof result === 'string' ? result : '';
            }

            return result.display_name ||
                result.displayName ||
                result.title ||
                result.name ||
                (result.setting && (
                    result.setting.title ||
                    result.setting.name
                )) ||
                '';
        },

        getAliases(result) {
            if (!result || typeof result !== 'object') {
                return [];
            }

            if (Array.isArray(result.aliases)) {
                return result.aliases;
            }

            if (typeof result.aliases === 'string') {
                return [result.aliases];
            }

            if (typeof result.alias === 'string') {
                return [result.alias];
            }

            if (Array.isArray(result.alias)) {
                return result.alias;
            }

            return [];
        },

        getAbctransposerUrl(result) {
            const setting = result && result.setting;

            if (!setting || !setting.tunebook) {
                return null;
            }

            const params = new URLSearchParams();
            params.set('tunebook', setting.tunebook);

            if (setting.group) {
                params.set('set', setting.group);

                if (
                    setting.settuneindex !== undefined &&
                    setting.settuneindex !== null
                ) {
                    params.set(
                        'settuneindex',
                        setting.settuneindex,
                    );
                }
            } else if (
                setting.index !== undefined &&
                setting.index !== null
            ) {
                params.set('tune', setting.index);
            } else {
                return null;
            }

            return `${TRANSPOSER_ORIGIN}/index.php?${params.toString()}`;
        },

        getSpillefolkUrl(result) {
            if (!result || typeof result !== 'object') {
                return null;
            }

            const setting = result.setting || {};
            const directUrl =
                result.url ||
                result.externalUrl ||
                result.external_url ||
                setting.url;

            if (typeof directUrl === 'string' && directUrl.trim()) {
                try {
                    const parsedUrl = new URL(directUrl.trim());

                    if (
                        parsedUrl.protocol === 'https:' ||
                        parsedUrl.protocol === 'http:'
                    ) {
                        return parsedUrl.href;
                    }
                } catch (error) {
                    // Bei ungültiger URL die ID-Variante versuchen.
                }
            }

            const settingID = this.getSettingID(result);

            if (settingID === null || !settingID.trim()) {
                return null;
            }

            return `${SPILLEFOLK_TUNE_URL}?key=${encodeURIComponent(
                settingID,
            )}`;
        },

        getAkkerboomUrl(result) {
            if (!result || typeof result !== 'object') {
                return null;
            }

            const setting = result.setting || {};
            const directUrl =
                result.url ||
                result.resultUrl ||
                result.result_url ||
                result.externalUrl ||
                result.external_url ||
                result.pageUrl ||
                result.page_url ||
                setting.url ||
                setting.externalUrl ||
                setting.external_url ||
                setting.pageUrl ||
                setting.page_url;

            if (typeof directUrl !== 'string' || !directUrl.trim()) {
                return null;
            }

            try {
                const parsedUrl = new URL(directUrl.trim());

                if (
                    parsedUrl.protocol === 'https:' ||
                    parsedUrl.protocol === 'http:'
                ) {
                    return parsedUrl.href;
                }
            } catch (error) {
                // Keine lokale Folkwiki-URL aus einer fremden ID bauen.
            }

            return null;
        },

        getExternalUrl(source, result) {
            if (source === 'abctransposer') {
                return this.getAbctransposerUrl(result);
            }

            if (source === 'spillefolk') {
                return this.getSpillefolkUrl(result);
            }

            if (source === 'akkerboom') {
                return this.getAkkerboomUrl(result);
            }

            return null;
        },

        getDisplaySetting(source, result) {
            const setting = {
                ...((result && result.setting) || {}),
            };

            // Fremde IDs ohne externe URL nicht als lokale Folkwiki-IDs
            // weiterreichen.
            if (
                (
                    source === 'spillefolk' ||
                    source === 'akkerboom'
                ) &&
                !this.getExternalUrl(source, result)
            ) {
                delete setting.tune_id;
                delete setting.settingID;
                delete setting.setting_id;
            }

            return setting;
        },

        getDisplaySettingID(source, result) {
            if (
                (
                    source === 'spillefolk' ||
                    source === 'akkerboom'
                ) &&
                !this.getExternalUrl(source, result)
            ) {
                return null;
            }

            return this.getSettingID(result);
        },

        getResultsPayload() {
            return this.lastResults.map((result) => {
                // Dieselbe ID und dieselbe URL wie in der lokalen Anzeige.
                const settingID = this.getFolkwikiSettingID(result);
                const url = this.getFolkwikiResultUrl(result);

                return {
                    setting: result.setting || {},
                    display_name: this.getDisplayName(result),
                    aliases: this.getAliases(result),
                    score: typeof result.score === 'number'
                        ? result.score
                        : null,
                    setting_id: settingID,
                    settingID,
                    url: url || '',
                    source: 'folkwiki',
                };
            });
        },

        handleTransposerMessage(event) {
            const frame = this.$refs.transposerFrame;

            if (event.origin !== TRANSPOSER_ORIGIN) return;
            if (!frame || event.source !== frame.contentWindow) return;

            const message = event.data;
            if (!message || typeof message !== 'object') return;

            if (
                message.type ===
                'abctransposer:ready-for-folkwiki-results'
            ) {
                this.folkwikiResultsReady = true;
                this.sendFolkwikiResultsToIframe();
                return;
            }

            if (
                message.type === 'folkwiki:ready' ||
                message.type === 'abctransposer:ready-for-search'
            ) {
                this.transposerReady = true;
                this.sendContourToIframe();
                this.sendNameSearchToTransposer();
                return;
            }

            if (
                this.transposerNameRequestId &&
                message.requestId === this.transposerNameRequestId
            ) {
                if (
                    message.type === 'abctransposer:name-results' &&
                    Array.isArray(message.results)
                ) {
                    this.externalResults = message.results;
                    this.externalSearchError = '';
                    return;
                }

                if (message.type === 'abctransposer:name-error') {
                    this.externalSearchError =
                        message.error ||
                        'Abctransposer name search failed';
                    return;
                }
            }

            if (
                !this.transposerRequestId ||
                message.requestId !== this.transposerRequestId
            ) {
                return;
            }

            if (
                message.type === 'folkwiki:results' &&
                Array.isArray(message.results)
            ) {
                this.externalResults = message.results;
                this.externalSearchError = '';
                return;
            }

            if (message.type === 'folkwiki:error') {
                this.externalSearchError =
                    message.error || 'Abctransposer search failed';
            }
        },

        handleSpillefolkMessage(event) {
            const frame = this.$refs.spillefolkFrame;

            if (event.origin !== GITHUB_PAGES_ORIGIN) return;
            if (!frame || event.source !== frame.contentWindow) return;

            const message = event.data;
            if (!message || typeof message !== 'object') return;

            if (
                message.type ===
                'folkwiki:ready-for-abctransposer-search'
            ) {
                this.spillefolkReady = true;
                this.sendContourToSpillefolk();
                this.sendNameSearchToSpillefolk();
                return;
            }

            if (
                this.spillefolkNameRequestId &&
                message.requestId === this.spillefolkNameRequestId
            ) {
                if (
                    message.type === 'spillefolk:name-results' &&
                    Array.isArray(message.results)
                ) {
                    this.spillefolkResults = message.results;
                    this.spillefolkSearchError = '';
                    return;
                }

                if (message.type === 'spillefolk:name-error') {
                    this.spillefolkSearchError =
                        message.error ||
                        'Spillefolk name search failed';
                    return;
                }
            }

            if (
                !this.spillefolkRequestId ||
                message.requestId !== this.spillefolkRequestId
            ) {
                return;
            }

            if (
                message.type === 'abctransposer:results' &&
                Array.isArray(message.results)
            ) {
                this.spillefolkResults = message.results;
                this.spillefolkSearchError = '';
                return;
            }

            if (message.type === 'abctransposer:error') {
                this.spillefolkSearchError =
                    message.error || 'Spillefolk search failed';
            }
        },

        handleAkkerboomMessage(event) {
            const frame = this.$refs.akkerboomFrame;

            if (event.origin !== GITHUB_PAGES_ORIGIN) return;
            if (!frame || event.source !== frame.contentWindow) return;

            const message = event.data;
            if (!message || typeof message !== 'object') return;

            if (
                message.type ===
                    'folkwiki:ready-for-abctransposer-search' ||
                message.type === 'akkerboom:ready-for-search'
            ) {
                this.akkerboomReady = true;
                this.sendContourToAkkerboom();
                this.sendNameSearchToAkkerboom();
                return;
            }

            if (
                this.akkerboomNameRequestId &&
                message.requestId === this.akkerboomNameRequestId
            ) {
                if (
                    message.type === 'akkerboom:name-results' &&
                    Array.isArray(message.results)
                ) {
                    this.akkerboomResults = message.results;
                    this.akkerboomSearchError = '';
                    return;
                }

                if (message.type === 'akkerboom:name-error') {
                    this.akkerboomSearchError =
                        message.error ||
                        'Akkerboom name search failed';
                    return;
                }
            }

            if (
                !this.akkerboomRequestId ||
                message.requestId !== this.akkerboomRequestId
            ) {
                return;
            }

            if (
                message.type === 'abctransposer:results' &&
                Array.isArray(message.results)
            ) {
                this.akkerboomResults = message.results;
                this.akkerboomSearchError = '';
                return;
            }

            if (message.type === 'abctransposer:error') {
                this.akkerboomSearchError =
                    message.error || 'Akkerboom search failed';
            }
        },

        sendFolkwikiResultsToIframe() {
            const frame = this.$refs.transposerFrame;

            if (!frame || !frame.contentWindow) return;

            frame.contentWindow.postMessage(
                {
                    type: 'folkwiki:additional-results',
                    results: this.getResultsPayload(),
                },
                TRANSPOSER_ORIGIN,
            );
        },

        sendFolkwikiResultsToParent() {
            if (!this.isEmbedded || window.parent === window) return;

            window.parent.postMessage(
                {
                    type: 'folkwiki:additional-results',
                    results: this.getResultsPayload(),
                },
                TRANSPOSER_ORIGIN,
            );
        },

        sendContourToIframe() {
            if (
                this.lastSearchType === 'name' ||
                !this.transposerReady ||
                this.transposerRequestId ||
                !this.hasContour
            ) {
                return;
            }

            const frame = this.$refs.transposerFrame;
            if (!frame || !frame.contentWindow) return;

            this.transposerRequestId =
                `${Date.now()}-${Math.random().toString(36).slice(2)}`;

            frame.contentWindow.postMessage(
                {
                    type: 'folkwiki:search',
                    requestId: this.transposerRequestId,
                    contour: this.lastContour.trim(),
                },
                TRANSPOSER_ORIGIN,
            );
        },

        sendNameSearchToTransposer() {
            if (
                !this.transposerReady ||
                this.transposerNameRequestId ||
                this.lastSearchType !== 'name' ||
                !this.lastNameQuery.trim()
            ) {
                return;
            }

            const frame = this.$refs.transposerFrame;
            if (!frame || !frame.contentWindow) return;

            this.transposerNameRequestId =
                `${Date.now()}-${Math.random().toString(36).slice(2)}`;

            frame.contentWindow.postMessage(
                {
                    type: 'folkwiki:name-search',
                    requestId: this.transposerNameRequestId,
                    query: this.lastNameQuery.trim(),
                },
                TRANSPOSER_ORIGIN,
            );
        },

        sendContourToSpillefolk() {
            if (
                this.lastSearchType === 'name' ||
                !this.spillefolkReady ||
                this.spillefolkRequestId ||
                !this.hasContour
            ) {
                return;
            }

            const frame = this.$refs.spillefolkFrame;
            if (!frame || !frame.contentWindow) return;

            this.spillefolkRequestId =
                `${Date.now()}-${Math.random().toString(36).slice(2)}`;

            frame.contentWindow.postMessage(
                {
                    type: 'abctransposer:search',
                    requestId: this.spillefolkRequestId,
                    contour: this.lastContour.trim(),
                },
                GITHUB_PAGES_ORIGIN,
            );
        },

        sendNameSearchToSpillefolk() {
            if (
                !this.spillefolkReady ||
                this.spillefolkNameRequestId ||
                this.lastSearchType !== 'name' ||
                !this.lastNameQuery.trim()
            ) {
                return;
            }

            const frame = this.$refs.spillefolkFrame;
            if (!frame || !frame.contentWindow) return;

            this.spillefolkNameRequestId =
                `${Date.now()}-${Math.random().toString(36).slice(2)}`;

            frame.contentWindow.postMessage(
                {
                    type: 'akkerboom:name-search',
                    requestId: this.spillefolkNameRequestId,
                    query: this.lastNameQuery.trim(),
                },
                GITHUB_PAGES_ORIGIN,
            );
        },

        sendContourToAkkerboom() {
            if (
                this.lastSearchType === 'name' ||
                !this.akkerboomReady ||
                this.akkerboomRequestId ||
                !this.hasContour
            ) {
                return;
            }

            const frame = this.$refs.akkerboomFrame;
            if (!frame || !frame.contentWindow) return;

            this.akkerboomRequestId =
                `${Date.now()}-${Math.random().toString(36).slice(2)}`;

            frame.contentWindow.postMessage(
                {
                    type: 'abctransposer:search',
                    requestId: this.akkerboomRequestId,
                    contour: this.lastContour.trim(),
                },
                GITHUB_PAGES_ORIGIN,
            );
        },

        sendNameSearchToAkkerboom() {
            if (
                !this.akkerboomReady ||
                this.akkerboomNameRequestId ||
                this.lastSearchType !== 'name' ||
                !this.lastNameQuery.trim()
            ) {
                return;
            }

            const frame = this.$refs.akkerboomFrame;
            if (!frame || !frame.contentWindow) return;

            this.akkerboomNameRequestId =
                `${Date.now()}-${Math.random().toString(36).slice(2)}`;

            frame.contentWindow.postMessage(
                {
                    type: 'akkerboom:name-search',
                    requestId: this.akkerboomNameRequestId,
                    query: this.lastNameQuery.trim(),
                },
                GITHUB_PAGES_ORIGIN,
            );
        },
    },
};
</script>

<style scoped>
.resultsTableWrapper {
    display: block;
    max-width: min(90vh, 90vw);
}

.resultsTable > a:nth-child(odd) {
    background: #efefef;
}

.no-local-results {
    margin: 1rem 0;
}

.contour-debug {
    margin: 1rem 0;
    padding: 0.75rem;
    background: #f4f4f4;
    overflow-wrap: anywhere;
}

.contour-debug pre {
    margin-bottom: 0;
    white-space: pre-wrap;
}

.external-results {
    margin-top: 2rem;
}

.external-source-name {
    color: #d4135b;
}

.external-error {
    color: #b00020;
}

.hidden-search-frame {
    position: absolute;
    width: 1px;
    height: 1px;
    left: -10000px;
    border: 0;
}
</style>
