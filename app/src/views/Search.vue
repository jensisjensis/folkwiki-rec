<template>
    <div class="search">
        <router-link to="/" class="search-title">
            Folkwiki - search by recording
        </router-link>

        <RecorderButton
            ref="recorderButton"
            class="mx-auto my-xl-5 pt-5"
            @clickFileUpload="$refs.fileUpload.click()"
        />

        <input
            id="audio-upload"
            ref="fileUpload"
            type="file"
            accept="audio/*"
            style="display: none"
            @change="audioFileChanged"
        >

        <v-container>
            <v-row
                wrap
                justify="center"
            >
                <v-col
                    class="mx-5 pt-8 pb-0"
                    sm="6"
                    md="8"
                >
                    <v-text-field
                        v-model="textQuery"
                        label="Search by name"
                        solo
                        @keypress.enter="nameQuery"
                    >
                        <template #append>
                            <v-icon @click="nameQuery">
                                {{ icons.magnify }}
                            </v-icon>
                        </template>
                    </v-text-field>
                </v-col>
            </v-row>
        </v-container>

        <v-container class="tuneProgress">
            <v-progress-linear
                :class="{ Transparent: indexLoaded }"
                indeterminate
                rounded
            />
        </v-container>

        <v-snackbar
            v-model="snackbar"
            class="text-center"
            :timeout="3000"
        >
            {{ snackbarText }}
        </v-snackbar>
    </div>
</template>

<script>
import RecorderButton from '@/components/RecorderButton';
import ffBackend from '@/services/backend';
import audioService from '@/services/audio';
import store from '@/services/store';
import eventBus from '@/eventBus';
import {
    mdiMagnify,
    mdiTimerOutline,
    mdiTimerOffOutline,
} from '@mdi/js';

// Origins, die Folkwiki als Parent dieser eingebetteten Suche akzeptiert.
// Die GitHub-Pages-Origin wird auch von spillefolk-rec verwendet.
// Falls du lokal testest, ergänze hier die genaue Origin der Parent-Seite.
const ALLOWED_PARENT_ORIGINS = [
    'https://www.abctransposer.de',
    'https://jensisjensis.github.io',
];

export default {
    name: 'SearchView',

    components: {
        RecorderButton,
    },

    data() {
        return {
            snackbar: null,
            snackbarText: null,

            textQuery: '',
            offlineButton: true,
            indexLoaded: store.state.indexLoaded,
            contourQueryStarted: false,
            pendingAbctransposerMessages: [],

            icons: {
                magnify: mdiMagnify,
                timerOutline: mdiTimerOutline,
                timerOffOutline: mdiTimerOffOutline,
            },
        };
    },

    created() {
        eventBus.$emit('parentViewActivated');

        // Den Listener registrieren, bevor das Ready-Signal gesendet wird.
        window.addEventListener(
            'message',
            this.handleAbctransposerMessage,
        );

        eventBus.$on('searchError', this.onSearchError);

        if (this.indexLoaded) {
            this.runUrlContourQuery();
        } else {
            eventBus.$on('indexLoaded', this.onIndexLoaded);
        }

        // Dem einbettenden Parent mitteilen, dass Folkwiki Nachrichten für
        // die Kontursuche entgegennehmen kann.
        if (window.parent !== window) {
            ALLOWED_PARENT_ORIGINS.forEach((origin) => {
                window.parent.postMessage(
                    {
                        type: 'folkwiki:ready-for-abctransposer-search',
                    },
                    origin,
                );
            });
        }
    },

    beforeDestroy() {
        window.removeEventListener(
            'message',
            this.handleAbctransposerMessage,
        );

        eventBus.$off('indexLoaded', this.onIndexLoaded);
        eventBus.$off('searchError', this.onSearchError);
    },

    methods: {
        normalizeResults(results, context) {
            if (Array.isArray(results)) {
                return results;
            }

            console.error(
                `[Folkwiki] Backend lieferte kein Ergebnis-Array (${context}):`,
                results,
            );

            return [];
        },

        onIndexLoaded() {
            this.indexLoaded = true;
            eventBus.$off('indexLoaded', this.onIndexLoaded);

            // Anfragen abarbeiten, die vor dem Laden des Suchindex ankamen.
            const pendingMessages =
                this.pendingAbctransposerMessages.slice();

            this.pendingAbctransposerMessages = [];

            pendingMessages.forEach((request) => {
                this.runAbctransposerContourQuery(request);
            });

            // Die bestehende URL-basierte Suche beibehalten.
            this.runUrlContourQuery();
        },

        onSearchError(errorMsg) {
            this.snackbar = true;
            this.snackbarText = errorMsg || 'An error occurred';
        },

        handleAbctransposerMessage(event) {
            if (!ALLOWED_PARENT_ORIGINS.includes(event.origin)) {
                return;
            }

            // Nur Nachrichten des einbettenden Fensters akzeptieren.
            if (event.source !== window.parent) {
                return;
            }

            const message = event.data;

            if (!message || typeof message !== 'object') {
                return;
            }

            if (message.type !== 'abctransposer:search') {
                return;
            }

            if (
                typeof message.requestId !== 'string' ||
                !message.requestId
            ) {
                console.warn(
                    '[Contour-search iframe] search request has no requestId',
                    message,
                );
                return;
            }

            if (
                typeof message.contour !== 'string' ||
                !message.contour.trim()
            ) {
                console.warn(
                    '[Contour-search iframe] search request has no contour',
                    message,
                );
                return;
            }

            const request = {
                requestId: message.requestId,
                contour: message.contour.trim(),
                origin: event.origin,
            };

            console.log(
                '[Contour-search iframe] contour search request received:',
                {
                    requestId: request.requestId,
                    contourLength: request.contour.length,
                    indexLoaded: this.indexLoaded,
                },
            );

            if (!this.indexLoaded) {
                this.pendingAbctransposerMessages.push(request);

                console.log(
                    '[Contour-search iframe] request queued until index is loaded',
                    request.requestId,
                );

                return;
            }

            this.runAbctransposerContourQuery(request);
        },

        async runAbctransposerContourQuery(request) {
            try {
                const rawResults = await ffBackend.runTranscriptionQuery(
                    request.contour,
                );
                const results = this.normalizeResults(
                    rawResults,
                    'iframe-Kontursuche',
                );

                console.log(
                    '[Contour-search iframe] contour search completed:',
                    {
                        requestId: request.requestId,
                        resultCount: results.length,
                    },
                );

                window.parent.postMessage(
                    {
                        type: 'abctransposer:results',
                        requestId: request.requestId,
                        results,
                    },
                    request.origin,
                );
            } catch (error) {
                const errorMessage =
                    error && error.message
                        ? error.message
                        : 'Folkwiki contour search failed';

                console.error(
                    '[Contour-search iframe] contour search failed:',
                    {
                        requestId: request.requestId,
                        error: errorMessage,
                    },
                );

                window.parent.postMessage(
                    {
                        type: 'abctransposer:error',
                        requestId: request.requestId,
                        error: errorMessage,
                    },
                    request.origin,
                );
            }
        },

        async runUrlContourQuery() {
            if (!this.indexLoaded || this.contourQueryStarted) {
                return;
            }

            const routeContour =
                this.$route &&
                this.$route.query &&
                this.$route.query.contour;

            const urlContour = new URLSearchParams(window.location.search)
                .get('contour');

            const contourValue = Array.isArray(routeContour)
                ? routeContour[0]
                : routeContour;

            const contour = String(
                contourValue || urlContour || '',
            ).trim();

            if (!contour) {
                return;
            }

            this.contourQueryStarted = true;

            try {
                const rawResults = await ffBackend.runTranscriptionQuery(
                    contour,
                );
                const results = this.normalizeResults(
                    rawResults,
                    'URL-Kontursuche',
                );

                store.state.lastResults = results;
                this.$router.push({ name: 'results' });
                eventBus.$emit('childViewActivated');
            } catch (error) {
                console.error(error);
                this.snackbar = true;
                this.snackbarText =
                    error && error.message
                        ? error.message
                        : 'The contour search failed';
            }
        },

        async nameQuery() {
            const query = String(this.textQuery || '').trim();

            if (query.length < 2) {
                this.snackbar = true;
                this.snackbarText = 'The search query is too short';
                return;
            }

            try {
                const rawResults = await ffBackend.runNameQuery(query);
                const results = this.normalizeResults(
                    rawResults,
                    'Namenssuche',
                );

                store.state.lastResults = results;
                this.$router.push({ name: 'results' });
                eventBus.$emit('childViewActivated');
            } catch (error) {
                console.error(error);
                this.snackbar = true;
                this.snackbarText =
                    error && error.message
                        ? error.message
                        : 'The name search failed';
            }
        },

        placeholderMethod() {
            console.debug('placeholder action');
        },

        advancedMode(mode) {
            store.userSettings.advancedMode = mode;
        },

        async audioFileChanged(event) {
            try {
                store.setSearchState(store.searchStates.WORKING);

                console.time('file-upload');
                const file = event.target.files[0];

                if (!file) {
                    return;
                }

                const url = URL.createObjectURL(file);
                const audioData =
                    await audioService.urlToTimeDomainData(url);

                console.timeEnd('file-upload');

                console.time('feed-pcm-signal');
                await ffBackend.feedEntirePCMSignal(audioData);
                console.timeEnd('feed-pcm-signal');

                await ffBackend.submitFilledBuffer();
            } catch (error) {
                console.error(error);
            } finally {
                store.setSearchState(store.searchStates.READY);
            }
        },
    },
};
</script>

<style scoped>
.search-title {
    display: block;
    margin: 20px auto 0;
    text-align: center;
    font-size: 1.5rem;
    font-weight: bold;
    color: inherit;
    text-decoration: none;
}

.tuneProgress {
    max-width: 50%;
    opacity: 1;
}

.Transparent {
    opacity: 0;
}

.noFlexGrow {
    flex-grow: 0;
}
</style>
