<template>
    <v-container class="viewContainerWrapper">
        <h1 class="my-2">
            History
        </h1>

        <v-list class="resultsTable">
            <HistoryRow
                v-for="historyRow in historyRowsProps"
                :key="`${historyRow.timestamp}`"
                :name="historyRow.name"
                :aliases="historyRow.aliases"
                :descriptor="historyRow.descriptor"
                :timestamp="historyRow.timestamp"
                :url="historyRow.url"
            />
        </v-list>
    </v-container>
</template>

<script>
import eventBus from '@/eventBus';
import store from '@/services/store';
import HistoryRow from '@/components/HistoryRow';
import utils from '@/js/utils';
import { tuneUrl } from '@/js/tuneUrl';

const TRANSPOSER_ORIGIN = 'https://www.abctransposer.de';

export default {
    name: 'HistoryView',

    components: {
        HistoryRow,
    },

    data: function () {
        return {
            historyItems: [],
            historyRowsProps: [],
        };
    },

    created: function () {
        eventBus.$emit('parentViewActivated');

        store.getHistoryItems().then((historyItems) => {
            this.historyItems = historyItems.filter(
                historyItem => historyItem.result && !historyItem.result.contour
            );

            this.historyRowsProps = this.historyItems.map((historyItem) => {
                const result = historyItem.result || {};
                const setting = result.setting || {};
                const url = this.getHistoryUrl(result, setting);

                if (!url) {
                    console.warn('[History: keine URL erzeugt]', {
                        setting,
                        result,
                    });
                }

                return {
                    name: utils.parseDisplayableName(result.displayName || ''),
                    aliases: (result.aliases || []).map(alias =>
                        utils.parseDisplayableName(alias)
                    ),
                    descriptor: utils.parseDisplayableDescription(setting),
                    timestamp: historyItem.timestamp,
                    url: url || '',
                };
            });
        });
    },

    methods: {
        getHistoryUrl(result, setting) {
            // Gespeicherte vollständige URL bevorzugen. Das ist wichtig für
            // Ergebnisse aus anderen Quellen, etwa Spillefolk.
            if (
                typeof result.url === 'string' &&
                result.url.trim()
            ) {
                return result.url.trim();
            }

            // Abctransposer-Einträge: Link mit Tunebook und Tune-/Set-Index.
            if (setting.tunebook) {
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

                    return `${TRANSPOSER_ORIGIN}/index.php?${params.toString()}`;
                }

                if (
                    setting.index !== undefined &&
                    setting.index !== null
                ) {
                    params.set('tune', setting.index);
                    return `${TRANSPOSER_ORIGIN}/index.php?${params.toString()}`;
                }

                console.warn(
                    '[History: Abctransposer-Eintrag ohne Tune- oder Set-Index]',
                    setting
                );

                return null;
            }

            // Folkwiki-Fallback für History-Einträge ohne gespeicherte URL.
            const settingID =
                result.settingID != null && result.settingID !== ''
                    ? result.settingID
                    : setting.tune_id;

            return settingID != null && settingID !== ''
                ? tuneUrl(String(settingID))
                : null;
        },
    },
};
</script>

<style scoped>
</style>
