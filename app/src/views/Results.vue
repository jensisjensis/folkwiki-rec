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
                    v-for="(result, index) in lastResults"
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
                    Additional matches from Abctransposer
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
                        v-for="(result, index) in externalResults"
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
                    Additional matches from Abctransposer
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
                        v-for="(result, index) in externalResults"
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
    </div>
</template>

<script>
import ResultRow from '@/components/ResultRow';
import store from '@/services/store';
import { tuneUrl } from '@/js/tuneUrl';

const TRANSPOSER_ORIGIN = 'https://www.abctransposer.de';

export default {
    name: 'SearchesView',

    components: {
        ResultRow,
    },

    data() {
        return {
            lastResults: store.state.lastResults || [],
            lastContour: store.state.lastContour,

            // If Folkwiki is embedded, send results to its parent instead
            // of creating another Abctransposer iframe.
            isEmbedded: window.parent !== window,

            externalResults: [],
            externalSearchError: '',

            transposerReady: false,
            transposerRequestId: null,

            folkwikiResultsReady: false,
        };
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
        // Listen for messages from the Abctransposer iframe when Folkwiki
        // is opened directly.
        window.addEventListener('message', this.handleTransposerMessage);
    },

    mounted() {
        // If Folkwiki is the child iframe, send its current results to
        // the Abctransposer parent once this Results view is mounted.
        this.sendFolkwikiResultsToParent();
    },

    beforeDestroy() {
        window.removeEventListener(
            'message',
            this.handleTransposerMessage,
        );
    },

    methods: {
        getSettingID(result) {
            const settingID =
                result.settingID !== undefined && result.settingID !== null
                    ? result.settingID
                    : result.setting_id;

            return settingID !== undefined && settingID !== null
                ? String(settingID)
                : null;
        },

        getResultKey(result, fallback) {
            const settingID = this.getSettingID(result);
            const tuneID =
                result &&
                result.setting &&
                result.setting.tune_id;

            return settingID || tuneID || fallback;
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
 