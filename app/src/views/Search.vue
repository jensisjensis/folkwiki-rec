<template>
    <div class="search">
        <router-link to="/" class="search-title">
            Folkwiki - search by recording
        </router-link>

        <div
            class="recorder-drop-zone"
            :class="{ 'is-dragging': dragActive }"
            @dragover.prevent="handleAudioDragOver"
            @dragleave.prevent="handleAudioDragLeave"
            @drop.prevent="handleAudioDrop"
        >
            <RecorderButton
                ref="recorderButton"
                class="mx-auto my-xl-5 pt-5"
                @clickFileUpload="$refs.fileUpload.click()"
            />

            <p class="drop-hint">
                or drag &amp; drop audio-file
            </p>
        </div>

        <input
            id="audio-upload"
            ref="fileUpload"
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac,.wma,.aiff,.aif,.webm,.3gp"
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
import Vue from 'vue';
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

// Nur Nachrichten von diesen Parent-Seiten akzeptieren.
const ALLOWED_PARENT_ORIGINS = [
    'https://www.abctransposer.de',
    'https://jensisjensis.github.io',
];

const FOLKWIKI_TUNE_BASE = 'https://www.folkwiki.se/Musik/';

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
            dragActive: false,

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

        // Das Ready-Signal nur an den tatsächlichen Parent senden.
        // Dadurch entstehen keine postMessage-Origin-Fehler durch
        // Sendeversuche an andere erlaubte, aber nicht aktuelle Origins.
        if (window.parent !== window) {
            const parentOrigin = this.getAllowedParentOrigin();

            if (parentOrigin) {
                window.parent.postMessage(
                    {
                        type: 'folkwiki:ready-for-abctransposer-search',
                    },
                    parentOrigin,
                );
            } else {
                console.warn(
                    '[Folkwiki] Parent origin is missing or not allowed; ' +
                    'ready message was not sent.',
                );
            }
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
        getAllowedParentOrigin() {
            if (!document.referrer) {
                return '';
            }

            try {
                const parentOrigin = new URL(document.referrer).origin;

                return ALLOWED_PARENT_ORIGINS.includes(parentOrigin)
                    ? parentOrigin
                    : '';
            } catch (error) {
                console.warn(
                    '[Folkwiki] Could not determine parent origin:',
                    error,
                );

                return '';
            }
        },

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

        getNumericFolkwikiSettingID(result) {
            if (!result || typeof result !== 'object') {
                return null;
            }

            const setting = result.setting || {};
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

            return null;
        },

        normalizeFolkwikiResult(result) {
            if (!result || typeof result !== 'object') {
                return result;
            }

            const settingID =
                this.getNumericFolkwikiSettingID(result);

            // Keine ID erfinden: Treffer ohne numerische Folkwiki-ID
            // unverändert lassen.
            if (!settingID) {
                return result;
            }

            return {
                ...result,
                setting: {
                    ...(result.setting || {}),
                    setting_id: settingID,
                },
                setting_id: settingID,
                settingID,
                url: `${FOLKWIKI_TUNE_BASE}${encodeURIComponent(
                    settingID,
                )}`,
            };
        },

        normalizeNameText(value) {
            return String(value || '')
                .toLowerCase()
                .replace(/ß/g, 'ss')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[’‘ʼ']/g, '')
                .replace(/\s+/g, ' ')
                .trim();
        },

        nameResultMatchesQuery(result, query) {
            const normalizedQuery = this.normalizeNameText(query);

            if (!normalizedQuery) {
                return false;
            }

            // Strings direkt unterstützen, falls das Backend sie liefert.
            if (typeof result === 'string') {
                return this.normalizeNameText(result)
                    .includes(normalizedQuery);
            }

            if (!result || typeof result !== 'object') {
                return false;
            }

            const names = [
                result.title,
                result.name,
                result.display_name,
                result.displayName,
            ];

            // Aliasse können als einzelner String oder als Liste vorliegen.
            const aliases = result.aliases || result.alias;

            if (Array.isArray(aliases)) {
                names.push(...aliases);
            } else if (typeof aliases === 'string') {
                names.push(aliases);
            }

            return names.some((name) => {
                const value = typeof name === 'string'
                    ? name
                    : name && typeof name === 'object'
                        ? name.title || name.name || name.display_name
                        : '';

                return this.normalizeNameText(value)
                    .includes(normalizedQuery);
            });
        },

        filterNameResults(results, query, context) {
            return this.normalizeResults(results, context)
                .filter((result) =>
                    this.nameResultMatchesQuery(result, query),
                );
        },

        onIndexLoaded() {
            this.indexLoaded = true;
            eventBus.$off('indexLoaded', this.onIndexLoaded);

            // Anfragen abarbeiten, die vor dem Laden des Suchindex ankamen.
            const pendingMessages =
                this.pendingAbctransposerMessages.slice();

            this.pendingAbctransposerMessages = [];

            pendingMessages.forEach((request) => {
                if (request.type === 'akkerboom:name-search') {
                    this.runAkkerboomNameQuery(request);
                } else {
                    this.runAbctransposerContourQuery(request);
                }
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

            const isContourSearch =
                message.type === 'abctransposer:search';

            const isNameSearch =
                message.type === 'akkerboom:name-search';

            if (!isContourSearch && !isNameSearch) {
                return;
            }

            if (
                typeof message.requestId !== 'string' ||
                !message.requestId
            ) {
                console.warn(
                    '[Folkwiki search iframe] Search request has no requestId',
                    message,
                );
                return;
            }

            const query = isNameSearch
                ? message.query
                : message.contour;

            if (typeof query !== 'string' || !query.trim()) {
                console.warn(
                    '[Folkwiki search iframe] Search request has no query',
                    message,
                );
                return;
            }

            const request = {
                type: message.type,
                requestId: message.requestId,
                origin: event.origin,
                ...(isNameSearch
                    ? { query: query.trim() }
                    : { contour: query.trim() }),
            };

            if (!this.indexLoaded) {
                this.pendingAbctransposerMessages.push(request);
                return;
            }

            if (isNameSearch) {
                this.runAkkerboomNameQuery(request);
            } else {
                this.runAbctransposerContourQuery(request);
            }
        },

        async runAkkerboomNameQuery(request) {
            try {
                const rawResults = await ffBackend.runNameQuery(
                    request.query,
                );

                const results = this.filterNameResults(
                    rawResults,
                    request.query,
                    'Akkerboom-Namenssuche',
                ).map(result => this.normalizeFolkwikiResult(result));

                window.parent.postMessage(
                    {
                        type: 'folkwiki:name-results',
                        requestId: request.requestId,
                        results,
                    },
                    request.origin,
                );
            } catch (error) {
                const errorMessage =
                    error && error.message
                        ? error.message
                        : 'Folkwiki name search failed';

                console.error(
                    '[Folkwiki search iframe] name search failed:',
                    {
                        requestId: request.requestId,
                        error: errorMessage,
                    },
                );

                window.parent.postMessage(
                    {
                        type: 'folkwiki:name-error',
                        requestId: request.requestId,
                        error: errorMessage,
                    },
                    request.origin,
                );
            }
        },

        async runAbctransposerContourQuery(request) {
            try {
                const rawResults = await ffBackend.runTranscriptionQuery(
                    request.contour,
                );

                const results = this.normalizeResults(
                    rawResults,
                    'iframe-Kontursuche',
                ).map(result => this.normalizeFolkwikiResult(result));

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

                Vue.set(store.state, 'lastSearchType', 'contour');
                Vue.set(store.state, 'lastNameQuery', '');
                Vue.set(store.state, 'lastContour', contour);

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

                const results = this.filterNameResults(
                    rawResults,
                    query,
                    'Namenssuche',
                );

                Vue.set(store.state, 'lastSearchType', 'name');
                Vue.set(store.state, 'lastNameQuery', query);
                Vue.set(store.state, 'lastContour', null);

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

        handleAudioDragOver() {
            this.dragActive = true;
        },

        handleAudioDragLeave(event) {
            // Verhindert, dass der Drop-Hinweis beim Wechsel zwischen
            // Elementen innerhalb des Drop-Bereichs kurz verschwindet.
            const nextElement = event.relatedTarget;

            if (
                nextElement &&
                event.currentTarget.contains(nextElement)
            ) {
                return;
            }

            this.dragActive = false;
        },

        async handleAudioDrop(event) {
            this.dragActive = false;

            const files =
                event.dataTransfer &&
                event.dataTransfer.files;

            const file = files && files.length
                ? files[0]
                : null;

            if (!file) {
                return;
            }

            const audioExtensions =
                /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|wma|aiff|aif|webm|3gp)$/i;

            const isAudioFile =
                (
                    typeof file.type === 'string' &&
                    file.type.startsWith('audio/')
                ) ||
                audioExtensions.test(file.name || '');

            if (!isAudioFile) {
                this.snackbar = true;
                this.snackbarText =
                    'Please drop an audio file, such as an MP3 or WAV.';
                return;
            }

            await this.processAudioFile(file);
        },

        async audioFileChanged(event) {
            const file =
                event.target &&
                event.target.files &&
                event.target.files[0];

            // Ermöglicht, dieselbe Datei später erneut auszuwählen.
            if (event.target) {
                event.target.value = '';
            }

            if (!file) {
                return;
            }

            await this.processAudioFile(file);
        },

        async processAudioFile(file) {
            let audioUrl = null;

            Vue.set(store.state, 'lastSearchType', 'contour');
            Vue.set(store.state, 'lastNameQuery', '');
            Vue.set(store.state, 'lastContour', null);

            try {
                store.setSearchState(store.searchStates.WORKING);

                console.time('file-upload');

                audioUrl = URL.createObjectURL(file);

                const audioData =
                    await audioService.urlToTimeDomainData(audioUrl);

                console.timeEnd('file-upload');

                console.time('feed-pcm-signal');

                await ffBackend.feedEntirePCMSignal(audioData);

                console.timeEnd('feed-pcm-signal');

                await ffBackend.submitFilledBuffer();

                // Bei deaktiviertem Advanced-Modus nur den
                // bestbewerteten Treffer auf der Ergebnisseite zeigen.
                if (
                    !store.userSettings.advancedMode &&
                    Array.isArray(store.state.lastResults)
                ) {
                    store.state.lastResults =
                        store.state.lastResults.slice(0, 1);
                }
            } catch (error) {
                console.error(error);
                this.snackbar = true;
                this.snackbarText =
                    error && error.message
                        ? error.message
                        : 'The audio file could not be processed.';
            } finally {
                if (audioUrl) {
                    URL.revokeObjectURL(audioUrl);
                }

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

.recorder-drop-zone {
    position: relative;
    margin: 0 auto;
    padding: 0.5rem;
    border: 2px dashed transparent;
    border-radius: 12px;
    transition:
        background-color 0.2s ease,
        border-color 0.2s ease;
}

.recorder-drop-zone.is-dragging {
    border-color: #d4135b;
    background-color: rgba(212, 19, 91, 0.08);
}

.drop-hint {
    margin: 10px 0 1rem;
    text-align: center;
    color: #666;
    font-size: 0.9rem;
    pointer-events: none;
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
