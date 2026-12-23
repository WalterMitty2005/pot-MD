import Database from 'tauri-plugin-sql-api';

let schemaReadyPromise = null;

/**
 * 确保 history 表及 record_type 列存在（向后兼容旧版 SQLite 数据库）
 */
export async function ensureHistorySchema(db) {
    if (!schemaReadyPromise) {
        schemaReadyPromise = (async () => {
            await db.execute(
                "CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, source TEXT NOT NULL, target TEXT NOT NULL, service TEXT NOT NULL, result TEXT NOT NULL, timestamp INTEGER NOT NULL, record_type TEXT DEFAULT 'translate')"
            );
            try {
                await db.execute("ALTER TABLE history ADD COLUMN record_type TEXT DEFAULT 'translate'");
            } catch {
                // 列已存在时 SQLite 会报错，忽略即可
            }
        })().catch((e) => {
            schemaReadyPromise = null;
            throw e;
        });
    }
    await schemaReadyPromise;
}

export function resetHistorySchemaCache() {
    schemaReadyPromise = null;
}

/**
 * 写入一条历史记录（支持 translate / image_translate / recognize）
 */
export async function addHistoryRecord({ text, source, target, service, result, recordType = 'translate' }) {
    const cleanText = typeof text === 'string' ? text.trim() : String(text ?? '').trim();
    const cleanResult = typeof result === 'string' ? result.trim() : JSON.stringify(result ?? '');
    if (!cleanText && !cleanResult) return;

    const db = await Database.load('sqlite:history.db');
    try {
        await ensureHistorySchema(db);
        await db.execute(
            'INSERT INTO history (text, source, target, service, result, timestamp, record_type) VALUES ($1, $2, $3, $4, $5, $6, $7)',
            [
                cleanText || cleanResult,
                source || 'auto',
                target || (recordType === 'recognize' ? 'recognize' : 'auto'),
                service || '',
                cleanResult,
                Date.now(),
                recordType,
            ]
        );
    } finally {
        await db.close();
    }
}
