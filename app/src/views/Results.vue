<template>
    <div>
        <v-container
            v-if="lastResults.length"
            class="viewContainerWrapper"
        >
            <h1 class="my-2">
                Results
            </h1>

            <v-list class="resultsTable">
                <ResultRow
                    v-for="(result, index) in displayedResults"
                    :key="getResultKey(result, `local-${index}`)"
                    :setting="result.setting || {}"
                    :display-name="result.display_name || result.displayName"
                    :aliases="result.aliases || []"
                    :setting-i-d="getSettingID(result)"
                    :score="result.score"
                />
            </v-list>

            <section
                v-if="externalResults.length || externalSearchError"
                class="external-results"
            >
                <h2 class="my-2">
                    Additional matches from
                    <span class="external-source-name">Abctransposer</span>
                </h2>

                <p
                    v-if="externalSearchError"
                    class="external-error"
                >
                    {{ externalSearchError }}
                </p>

                <v-list
                    v-if="externalResults.length"
                    class="resultsTable"
                >
                    <ResultRow
                        v-for="(result, index) in displayedExternalResults"
                        :key="getResultKey(result, `external-${index}`)"
                        :setting="result.setting || {}"
                        :display-name="result.display_name || result.displayName"
                        :aliases="result.aliases || []"
                        :setting-i-d="getSettingID(result)"
                        :score="result.score"
                        :result-url="getAbctransposerUrl(result)"
                    />
                </v-list>
            </section>

            <section
                v-if="spillefolkResults.length || spillefolkSearchError"
                class="external-results"
            >
                <h2 class="my-2">
                    Additional matches from
                    <span class="external-source-name">Spillefolk</span>
                </h2>

                <p
                    v-if="spillefolkSearchError"
                    class="external-error"
                >
                    {{ spillefolkSearchError }}
                </p>

                <v-list
                    v-if="spillefolkResults.length"
                    class="resultsTable"
                >
                    <ResultRow
                        v-for="(result, index) in displayedSpillefolkResults"
                        :key="getResultKey(result, `spillefolk-${index}`)"
                        :setting="getSpillefolkDisplaySetting(result)"
                        :display-name="result.display_name || result.displayName || ''"
                        :aliases="result.aliases || []"
                        :setting-i-d="getSpillefolkDisplaySettingID(result)"
                        :score="result.score"
                        :result-url="getSpillefolkUrl(result)"
                        source="spillefolk"
                    />
                </v-list>
            </section>

            <section
                v-if="akkerboomResults.length || akkerboomSearchError"
                class="external-results"
            >
                <h2 class="my-2">
                    Additional matches from
                    <span class="external-source-name">Akkerboom</span>
                </h2>

                <p
                    v-if="akkerboomSearchError"
                    class="external-error"
                >
                    {{ akkerboomSearchError }}
                </p>

                <v-list
                    v-if="akkerboomResults.length"
                    class="resultsTable"
                >
                    <ResultRow
                        v-for="(result, index) in displayedAkkerboomResults"
                        :key="getResultKey(result, `akkerboom-${index}`)"
                        :setting="result.setting || {}"
                        :display-name="result.display_name || result.displayName || ''"
                        :aliases="result.aliases || []"
                        :setting-i-d="getSettingID(result)"
                        :score="result.score"
                        :result-url="getAkkerboomUrl(result)"
                        source="akkerboom"
                    />
                </v-list>
            </section>
        </v-container>

        <v-container v-else>
            <h1 class="my-2">
                Results
            </h1>

            <div
                v-if="lastContour !== null"
                class="contour-debug"
            >
                <strong>Contour (Debug):</strong>
                <pre>{{ lastContour }}</pre>
            </div>

            <p>
                Record audio to search the melody database.
            </p>

            <section
                v-if="externalResults.length || externalSearchError"
                class="external-results"
            >
                <h2 class="my-2">
                    Additional matches from
                    <span class="external-source-name">Abctransposer</span>
                </h2>

                <p
                    v-if="externalSearchError"
                    class="external-error"
                >
                    {{ externalSearchError }}
                </p>

                <v-list
                    v-if="externalResults.length"
                    class="resultsTable"
                >
                    <ResultRow
                        v-for="(result, index) in displayedExternalResults"
                        :key="getResultKey(result, `external-${index}`)"
                        :setting="result.setting || {}"
                        :display-name="result.display_name || result.displayName"
                        :aliases="result.aliases || []"
                        :setting-i-d="getSettingID(result)"
                        :score="result.score"
                        :result-url="getAbctransposerUrl(result)"
                    />
                </v-list>
            </section>

            <section
                v-if="spillefolkResults.length || spillefolkSearchError"
                class="external-results"
            >
                <h2 class="my-2">
                    Additional matches from
                    <span class="external-source-name">Spillefolk</span>
                </h2>

                <p
                    v-if="spillefolkSearchError"
                    class="external-error"
                >
                    {{ spillefolkSearchError }}
                </p>

                <v-list
                    v-if="spillefolkResults.length"
                    class="resultsTable"
                >
                    <ResultRow
                        v-for="(result, index) in displayedSpillefolkResults"
                        :key="getResultKey(result, `spillefolk-${index}`)"
                        :setting="getSpillefolkDisplaySetting(result)"
                        :display-name="result.display_name || result.displayName || ''"
                        :aliases="result.aliases || []"
                        :setting-i-d="getSpillefolkDisplaySettingID(result)"
                        :score="result.score"
                        :result-url="getSpillefolkUrl(result)"
                        source="spillefolk"
                    />
                </v-list>
            </section>

            <section
                v-if="akkerboomResults.length || akkerboomSearchError"
                class="external-results"
            >
                <h2 class="my-2">
                    Additional matches from
                    <span class="external-source-name">Akkerboom</span>
                </h2>

                <p
                    v-if="akkerboomSearchError"
                    class="external-error"
                >
                    {{ akkerboomSearchError }}
                </p>

                <v-list
                    v-if="akkerboomResults.length"
                    class="resultsTable"
                >
                    <ResultRow
                        v-for="(result, index) in displayedAkkerboomResults"
                        :key="getResultKey(result, `akkerboom-${index}`)"
                        :setting="result.setting || {}"
                        :display-name="result.display_name || result.displayName || ''"
                        :aliases="result.aliases || []"
                        :setting-i-d="getSettingID(result)"
                        :score="result.score"
                        :result-url="getAkkerboomUrl(result)"
                        source="akkerboom"
                    />
                </v-list>
            </section>
        </v-container>

        <iframe
            v-if="!isEmbedded"
            ref="transposerFrame"
            title="Abctransposer contour search"
            src="https://www.abctransposer.de/mic.html"
            class="hidden-search-frame"
            tabindex="-1"
            aria-hidden="true"
        />

        <iframe
            v-if="!isEmbedded"
            ref="spillefolkFrame"
            title="Spillefolk contour search"
            src="https://jensisjensis.github.io/spillefolk-rec/"
            class="hidden-search-frame"
            tabindex="-1"
            aria-hidden="true"
        />

        <iframe
            v-if="!isEmbedded"
            ref="akkerboomFrame"
            title="Akkerboom contour search"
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
import { tuneUrl } from '@/js/tuneUrl';

const TRANSPOSER_ORIGIN = 'https://www.abctransposer.de';
const GITHUB_PAGES_ORIGIN = 'https://jensisjensis.github.io';
const SPILLEFOLK_TUNE_URL =
    'https://www.spillefolk.dk/nodesamling/visnode.php';

export default {
    name: 'SearchesView',

    components: {
        ResultRow,
    },

    data() {
        return {
            lastResults: store.state.lastResults || [],
            lastContour: store.state.lastContour,

            // If Folkwiki is embedded, do not create nested external iframes.
            isEmbedded: window.parent !== window,

            // Existing Abctransposer search state.
            externalResults: [],
            externalSearchError: '',
            transposerReady: false,
            transposerRequestId: null,
            folkwikiResultsReady: false,

            // Separate Spillefolk search state.
            spillefolkResults: [],
            spillefolkSearchError: '',
            spillefolkReady: false,
            spillefolkRequestId: null,

            // Separate Akkerboom search state.
            akkerboomResults: [],
            akkerboomSearchError: '',
            akkerboomReady: false,
            akkerboomRequestId: null,
        };
    },

    computed: {
        displayedResults() {
            return this.lastResults.slice(0, 3);
        },

        displayedExternalResults() {
            return this.externalResults.slice(0, 3);
        },

        displayedSpillefolkResults() {
            return this.spillefolkResults.slice(0, 3);
        },

        displayedAkkerboomResults() {
            return this.akkerboomResults.slice(0, 3);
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
        // Existing Abctransposer iframe communication.
        window.addEventListener(
            'message',
            this.handleTransposerMessage,
        );

        // Separate listener for the Spillefolk iframe.
        window.addEventListener(
            'message',
            this.handleSpillefolkMessage,
        );

        // Separate listener for the Akkerboom iframe.
        window.addEventListener(
            'message',
            this.handleAkkerboomMessage,
        );
    },

    mounted() {
        // If Folkwiki is embedded, send its current results to the parent.
        this.sendFolkwikiResultsToParent();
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
        getSettingID(result) {
            if (!result || typeof result !== 'object') {
                return null;
            }

            const setting = result.setting || {};

            const settingID =
                result.settingID !== undefined && result.settingID !== null
                    ? result.settingID
                    : result.setting_id !== undefined &&
                      result.setting_id !== null
                        ? result.setting_id
                        : setting.settingID !== undefined &&
                          setting.settingID !== null
                            ? setting.settingID
                            : setting.setting_id !== undefined &&
                              setting.setting_id !== null
                                ? setting.setting_id
                                : setting.tune_id;

            return settingID !== undefined && settingID !== null
                ? String(settingID)
                : null;
        },

        getResultKey(result, fallback) {
            const settingID = this.getSettingID(result);

            return settingID || fallback;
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
                    params.set('settuneindex', setting.settuneindex);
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

            // A complete URL supplied by the result takes precedence.
            if (typeof directUrl === 'string' && directUrl.trim()) {
                try {
                    const parsedUrl = new URL(directUrl);

                    if (
                        parsedUrl.protocol === 'https:' ||
                        parsedUrl.protocol === 'http:'
                    ) {
                        return parsedUrl.href;
                    }
                } catch (error) {
                    // Ignore invalid or relative URLs and try the ID fallback.
                }
            }

            // Spillefolk IDs are source-specific; never send them through
            // Folkwiki's tuneUrl() fallback.
            const settingID =
                result.settingID !== undefined && result.settingID !== null
                    ? result.settingID
                    : result.setting_id !== undefined &&
                      result.setting_id !== null
                        ? result.setting_id
                        : setting.settingID !== undefined &&
                          setting.settingID !== null
                            ? setting.settingID
                            : setting.setting_id !== undefined &&
                              setting.setting_id !== null
                                ? setting.setting_id
                                : setting.tune_id;

            if (
                settingID === undefined ||
                settingID === null ||
                String(settingID).trim() === ''
            ) {
                return null;
            }

            return `${SPILLEFOLK_TUNE_URL}?key=${encodeURIComponent(
                String(settingID),
            )}`;
        },

        getSpillefolkDisplaySetting(result) {
            const setting = {
                ...((result && result.setting) || {}),
            };

            // ResultRow otherwise falls back to Folkwiki's tuneUrl(setting.tune_id).
            // Remove that fallback if this Spillefolk result has no resolvable URL.
            if (!this.getSpillefolkUrl(result)) {
                delete setting.tune_id;
            }

            return setting;
        },

        getSpillefolkDisplaySettingID(result) {
            // Do not let ResultRow interpret an unknown Spillefolk ID as
            // a Folkwiki setting ID.
            return this.getSpillefolkUrl(result)
                ? this.getSettingID(result)
                : null;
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

            // A complete URL supplied by Akkerboom takes precedence.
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
                    // Skip invalid or relative URLs and try the ID fallback.
                }
            }

            // Akkerboom's tune ID may be on the result or inside setting.
            const settingID =
                result.settingID !== undefined && result.settingID !== null
                    ? result.settingID
                    : result.setting_id !== undefined &&
                      result.setting_id !== null
                        ? result.setting_id
                        : setting.settingID !== undefined &&
                          setting.settingID !== null
                            ? setting.settingID
                            : setting.setting_id !== undefined &&
                              setting.setting_id !== null
                                ? setting.setting_id
                                : setting.tune_id;

            if (
                settingID === undefined ||
                settingID === null ||
                String(settingID).trim() === ''
            ) {
                return null;
            }

            return tuneUrl(String(settingID));
        },

        getResultsPayload() {
            return (this.lastResults || []).map((result) => {
                const setting = result.setting || {};

                const settingID =
                    result.settingID !== undefined &&
                    result.settingID !== null
                        ? result.settingID
                        : result.setting_id !== undefined &&
                          result.setting_id !== null
                            ? result.setting_id
                            : setting.tune_id;

                return {
                    setting,
                    display_name:
                        result.display_name ||
                        result.displayName ||
                        '',
                    aliases: Array.isArray(result.aliases)
                        ? result.aliases
                        : [],
                    score: typeof result.score === 'number'
                        ? result.score
                        : null,
                    settingID: settingID != null
                        ? String(settingID)
                        : null,
                    url: settingID != null
                        ? tuneUrl(String(settingID))
                        : '',
                };
            });
        },

        handleTransposerMessage(event) {
            const frame = this.$refs.transposerFrame;

            // Accept messages only from the expected Abctransposer iframe.
            if (event.origin !== TRANSPOSER_ORIGIN) return;
            if (!frame || event.source !== frame.contentWindow) return;

            const message = event.data;
            if (!message || typeof message !== 'object') return;

            // Abctransposer's Results view is ready to receive Folkwiki results.
            if (
                message.type ===
                'abctransposer:ready-for-folkwiki-results'
            ) {
                this.folkwikiResultsReady = true;
                this.sendFolkwikiResultsToIframe();
                return;
            }

            // Existing Folkwiki-to-Abctransposer contour-search handshake.
            if (message.type === 'folkwiki:ready') {
                this.transposerReady = true;
                this.sendContourToIframe();
                return;
            }

            if (message.requestId !== this.transposerRequestId) return;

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

            // Both GitHub Pages apps share an origin, so verify the exact
            // iframe source as well as the origin.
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
                return;
            }

            if (message.requestId !== this.spillefolkRequestId) return;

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

            // Both GitHub Pages apps share an origin, so verify the exact
            // iframe source as well as the origin.
            if (event.origin !== GITHUB_PAGES_ORIGIN) return;
            if (!frame || event.source !== frame.contentWindow) return;

            const message = event.data;
            if (!message || typeof message !== 'object') return;

            if (
                message.type ===
                'folkwiki:ready-for-abctransposer-search'
            ) {
                this.akkerboomReady = true;
                this.sendContourToAkkerboom();
                return;
            }

            if (message.requestId !== this.akkerboomRequestId) return;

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
            if (!this.transposerReady) return;
            if (this.transposerRequestId) return;

            if (
                typeof this.lastContour !== 'string' ||
                !this.lastContour.trim()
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

        sendContourToSpillefolk() {
            if (!this.spillefolkReady) return;
            if (this.spillefolkRequestId) return;

            if (
                typeof this.lastContour !== 'string' ||
                !this.lastContour.trim()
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

        sendContourToAkkerboom() {
            if (!this.akkerboomReady) return;
            if (this.akkerboomRequestId) return;

            if (
                typeof this.lastContour !== 'string' ||
                !this.lastContour.trim()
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

.contour-debug {
    margin: 1rem 0;
    padding: 0.75rem;
    background: #f4f4f4;
    overflow-wrap: anywhere;
}

.contour-debug pre {
    white-space: pre-wrap;
    margin-bottom: 0;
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
