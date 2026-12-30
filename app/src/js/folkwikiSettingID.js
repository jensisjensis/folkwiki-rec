export function getFolkwikiSettingID(result) {
    if (!result || typeof result !== 'object') return null;
    const setting = result.setting || {};
    const candidates = [
        setting.setting_id,
        result.setting_id,
        setting.settingID,
        result.settingID,
        setting.tune_id,
    ];

    for (const candidate of candidates) {
        if (candidate === undefined || candidate === null) continue;
        const value = String(candidate).trim();
        if (/^\d+$/.test(value)) return value;
    }

    return null;
}
