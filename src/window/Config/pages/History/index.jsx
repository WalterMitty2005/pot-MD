import {
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    useDisclosure,
    Textarea,
    Button,
    ButtonGroup,
    Input,
    Pagination,
    Tooltip,
} from '@nextui-org/react';
import { readDir, BaseDirectory, readTextFile, exists } from '@tauri-apps/api/fs';
import { appConfigDir, join } from '@tauri-apps/api/path';
import { convertFileSrc } from '@tauri-apps/api/tauri';
import { writeText } from '@tauri-apps/api/clipboard';
import React, { useEffect, useMemo, useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import Database from 'tauri-plugin-sql-api';
import {
    MdExpandMore,
    MdExpandLess,
    MdContentCopy,
    MdDeleteOutline,
    MdEdit,
    MdSearch,
    MdDocumentScanner,
    MdScreenshotMonitor,
} from 'react-icons/md';

import * as builtinCollectionServices from '../../../../services/collection';
import * as builtinRecognizeServices from '../../../../services/recognize';
import * as builtinServices from '../../../../services/translate';
import { invoke_plugin } from '../../../../utils/invoke_plugin';
import { ensureHistorySchema, resetHistorySchemaCache } from '../../../../utils/history';
import { useConfig, useToastStyle } from '../../../../hooks';
import { LanguageFlag } from '../../../../utils/language';
import { store } from '../../../../utils/store';
import { osType } from '../../../../utils/env';
import {
    INSTANCE_NAME_CONFIG_KEY,
    ServiceSourceType,
    getDisplayInstanceName,
    getServiceName,
    getServiceSouceType,
} from '../../../../utils/service_instance';

const PAGE_SIZE = 15;

export default function History() {
    const [collectionServiceList] = useConfig('collection_service_list', []);
    const { isOpen, onOpen, onOpenChange } = useDisclosure();
    const [pluginList, setPluginList] = useState(null);
    const [instanceNames, setInstanceNames] = useState({});
    const [selectedItem, setSelectItem] = useState(null);
    const [rawItems, setRawItems] = useState([]);
    const [expandedKeys, setExpandedKeys] = useState({});
    const [filterType, setFilterType] = useState('all');
    const [keyword, setKeyword] = useState('');
    const [page, setPage] = useState(1);
    const toastStyle = useToastStyle();
    const { t } = useTranslation();

    useEffect(() => {
        loadPluginList();
        loadHistory();
    }, []);

    const loadHistory = async () => {
        try {
            const db = await Database.load('sqlite:history.db');
            await ensureHistorySchema(db);
            const rows = await db.select('SELECT * FROM history ORDER BY timestamp DESC, id DESC LIMIT 1000');
            await db.close();
            setRawItems(rows);

            // 预加载自定义服务实例名，方便折叠展开后直接展示（如 qwen4-max 等）
            const keys = Array.from(new Set(rows.map((r) => r.service).filter(Boolean)));
            const nameMap = {};
            for (const key of keys) {
                const cfg = (await store.get(key)) ?? {};
                if (cfg && cfg[INSTANCE_NAME_CONFIG_KEY]) {
                    nameMap[key] = cfg[INSTANCE_NAME_CONFIG_KEY];
                }
            }
            setInstanceNames(nameMap);
        } catch {
            setRawItems([]);
        }
    };

    const loadPluginList = async () => {
        const serviceTypeList = ['translate', 'recognize', 'collection'];
        let temp = {};
        for (const serviceType of serviceTypeList) {
            temp[serviceType] = {};
            if (await exists(`plugins/${serviceType}`, { dir: BaseDirectory.AppConfig })) {
                const plugins = await readDir(`plugins/${serviceType}`, { dir: BaseDirectory.AppConfig });
                for (const plugin of plugins) {
                    const infoStr = await readTextFile(`plugins/${serviceType}/${plugin.name}/info.json`, {
                        dir: BaseDirectory.AppConfig,
                    });
                    let pluginInfo = JSON.parse(infoStr);
                    if ('icon' in pluginInfo) {
                        const appConfigDirPath = await appConfigDir();
                        const iconPath = await join(
                            appConfigDirPath,
                            `/plugins/${serviceType}/${plugin.name}/${pluginInfo.icon}`
                        );
                        pluginInfo.icon = convertFileSrc(iconPath);
                    }
                    temp[serviceType][plugin.name] = pluginInfo;
                }
            }
        }
        setPluginList({ ...temp });
    };

    const getRecordType = (item) => {
        if (item.record_type) return item.record_type;
        if (item.target === 'recognize') return 'recognize';
        return 'translate';
    };

    const resolveServiceMeta = (item) => {
        const type = getRecordType(item);
        const serviceKey = item.service || '';
        const serviceName = getServiceName(serviceKey);
        const isPlugin = getServiceSouceType(serviceKey) === ServiceSourceType.PLUGIN;

        if (type === 'recognize') {
            if (isPlugin) {
                const info = pluginList?.recognize?.[serviceName];
                return {
                    icon: info?.icon || '',
                    label: getDisplayInstanceName(instanceNames[serviceKey], () => info?.display || serviceName),
                };
            }
            const info = builtinRecognizeServices?.[serviceName]?.info;
            const icon = info?.icon === 'system' ? `logo/${osType}.svg` : info?.icon || '';
            return {
                icon,
                label: getDisplayInstanceName(instanceNames[serviceKey], () =>
                    t(`services.recognize.${serviceName}.title`, { defaultValue: serviceName })
                ),
            };
        }

        if (isPlugin) {
            const info = pluginList?.translate?.[serviceName];
            return {
                icon: info?.icon || '',
                label: getDisplayInstanceName(instanceNames[serviceKey], () => info?.display || serviceName),
            };
        }
        const info = builtinServices?.[serviceName]?.info;
        return {
            icon: info?.icon || '',
            label: getDisplayInstanceName(instanceNames[serviceKey], () =>
                t(`services.translate.${serviceName}.title`, { defaultValue: serviceName })
            ),
        };
    };

    // 按类型筛选、关键词过滤，并将同一条翻译（同类型 + 同原文）自动折叠归组
    const groupedList = useMemo(() => {
        const kw = keyword.trim().toLowerCase();
        const filtered = rawItems.filter((item) => {
            const type = getRecordType(item);
            if (filterType !== 'all' && type !== filterType) return false;
            if (kw) {
                const hay = `${item.text || ''}\n${item.result || ''}`.toLowerCase();
                if (!hay.includes(kw)) return false;
            }
            return true;
        });

        const groupMap = new Map();
        const groups = [];

        for (const item of filtered) {
            const type = getRecordType(item);
            const normalizedText = (item.text || '').trim();
            // 文字识别按单条展示；翻译与截图翻译按“类型 + 原文”折叠合并
            const groupKey = type === 'recognize' ? `recognize:${item.id}` : `${type}:${normalizedText}`;
            if (!groupMap.has(groupKey)) {
                const group = {
                    key: groupKey,
                    type,
                    text: normalizedText,
                    source: item.source,
                    target: item.target,
                    latestTimestamp: item.timestamp,
                    entries: [item],
                };
                groupMap.set(groupKey, group);
                groups.push(group);
            } else {
                const group = groupMap.get(groupKey);
                group.entries.push(item);
                if (item.timestamp > group.latestTimestamp) {
                    group.latestTimestamp = item.timestamp;
                }
            }
        }
        return groups;
    }, [rawItems, filterType, keyword]);

    const totalPages = Math.max(1, Math.ceil(groupedList.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pagedGroups = useMemo(() => {
        const start = (currentPage - 1) * PAGE_SIZE;
        return groupedList.slice(start, start + PAGE_SIZE);
    }, [groupedList, currentPage]);

    const toggleExpand = (key) => {
        setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const deleteIds = async (ids) => {
        if (!ids || ids.length === 0) return;
        const db = await Database.load('sqlite:history.db');
        try {
            const placeholders = ids.map((_, idx) => `$${idx + 1}`).join(',');
            await db.execute(`DELETE FROM history WHERE id IN (${placeholders})`, ids);
        } finally {
            await db.close();
        }
        const idSet = new Set(ids);
        setRawItems((prev) => prev.filter((item) => !idSet.has(item.id)));
    };

    const clearData = async () => {
        const db = await Database.load('sqlite:history.db');
        try {
            await db.execute('DROP TABLE IF EXISTS history');
            await db.execute('VACUUM');
            resetHistorySchemaCache();
        } finally {
            await db.close();
        }
        setRawItems([]);
        setExpandedKeys({});
        setPage(1);
    };

    const updateData = async () => {
        if (!selectedItem) return;
        const db = await Database.load('sqlite:history.db');
        try {
            await db.execute('UPDATE history SET text=$1, result=$2 WHERE id=$3', [
                selectedItem.text,
                selectedItem.result,
                selectedItem.id,
            ]);
        } finally {
            await db.close();
        }
        setRawItems((prev) =>
            prev.map((item) =>
                item.id === selectedItem.id
                    ? { ...item, text: selectedItem.text, result: selectedItem.result }
                    : item
            )
        );
    };

    const formatDate = (ts) => {
        const date = new Date(ts);
        const pad = (n) => n.toString().padStart(2, '0');
        return `${date.getFullYear().toString().slice(2)}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(
            date.getHours()
        )}:${pad(date.getMinutes())}`;
    };

    const copyText = (txt) => {
        if (!txt) return;
        writeText(txt).then(() => {
            toast.success(t('common.copy_success'), { style: toastStyle });
        });
    };

    const filterTabs = [
        { key: 'all', label: t('config.history.all') },
        { key: 'translate', label: t('config.history.translate') },
        { key: 'image_translate', label: t('config.history.image_translate') },
        { key: 'recognize', label: t('config.history.recognize') },
    ];

    return (
        pluginList !== null && (
            <div className='flex flex-col gap-[12px]'>
                <Toaster />

                {/* 顶部筛选与搜索栏 */}
                <div className='flex flex-wrap items-center justify-between gap-[10px]'>
                    <div className='m3-surface-bar p-[4px] inline-flex items-center gap-[4px]'>
                        {filterTabs.map((tab) => {
                            const active = filterType === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type='button'
                                    onClick={() => {
                                        setFilterType(tab.key);
                                        setPage(1);
                                    }}
                                    className={`px-[12px] h-[30px] rounded-full text-[0.85rem] font-medium transition-colors ${
                                        active
                                            ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-semibold'
                                            : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className='flex items-center gap-[8px] flex-1 justify-end min-w-[200px]'>
                        <Input
                            size='sm'
                            radius='full'
                            variant='flat'
                            value={keyword}
                            onValueChange={(v) => {
                                setKeyword(v);
                                setPage(1);
                            }}
                            placeholder={t('config.history.search_placeholder')}
                            startContent={<MdSearch className='text-[17px] opacity-65' />}
                            className='max-w-[240px]'
                        />
                        <Button
                            size='sm'
                            variant='flat'
                            className='m3-btn-tonal h-[32px] px-[12px] text-[0.85rem] font-medium shrink-0'
                            isDisabled={rawItems.length === 0}
                            onPress={clearData}
                        >
                            {t('common.clear')}
                        </Button>
                    </div>
                </div>

                {/* 折叠分组列表 */}
                {pagedGroups.length === 0 ? (
                    <div className='m3-card py-[48px] text-center text-[0.9rem] text-[var(--md-sys-color-on-surface-variant)]'>
                        {t('config.history.empty')}
                    </div>
                ) : (
                    <div className='flex flex-col gap-[8px]'>
                        {pagedGroups.map((group) => {
                            const expanded = !!expandedKeys[group.key];
                            const firstEntry = group.entries[0];
                            const firstMeta = resolveServiceMeta(firstEntry);

                            return (
                                <div
                                    key={group.key}
                                    className='m3-card overflow-hidden'
                                >
                                    {/* 折叠摘要行 */}
                                    <div
                                        role='button'
                                        tabIndex={0}
                                        onClick={() => toggleExpand(group.key)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                toggleExpand(group.key);
                                            }
                                        }}
                                        className='px-[14px] py-[10px] flex items-center gap-[10px] cursor-pointer hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_5%,transparent)] transition-colors'
                                    >
                                        {/* 类型或首服务图标 */}
                                        {group.type === 'recognize' ? (
                                            <span className='w-[26px] h-[26px] rounded-[8px] bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-center shrink-0'>
                                                <MdDocumentScanner className='text-[16px]' />
                                            </span>
                                        ) : group.type === 'image_translate' ? (
                                            <span className='w-[26px] h-[26px] rounded-[8px] bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] flex items-center justify-center shrink-0'>
                                                <MdScreenshotMonitor className='text-[16px]' />
                                            </span>
                                        ) : firstMeta.icon ? (
                                            <img
                                                src={firstMeta.icon}
                                                className='h-[20px] w-[20px] rounded-[4px] object-contain shrink-0'
                                                draggable={false}
                                            />
                                        ) : null}

                                        {/* 原文与首条译文预览 */}
                                        <div className='flex-1 min-w-0'>
                                            <div className='flex items-center gap-[6px] min-w-0'>
                                                {group.type === 'recognize' && (
                                                    <span className='px-[6px] py-[1px] rounded-[6px] text-[0.72rem] font-medium bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] shrink-0'>
                                                        {t('config.history.recognize')}
                                                    </span>
                                                )}
                                                {group.type === 'image_translate' && (
                                                    <span className='px-[6px] py-[1px] rounded-[6px] text-[0.72rem] font-medium bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] shrink-0'>
                                                        {t('config.history.image_translate')}
                                                    </span>
                                                )}
                                                <p className='text-[0.92rem] font-medium text-[var(--md-sys-color-on-surface)] truncate'>
                                                    {group.text}
                                                </p>
                                            </div>
                                            {group.type !== 'recognize' && firstEntry?.result && (
                                                <p className='text-[0.82rem] text-[var(--md-sys-color-on-surface-variant)] truncate mt-[2px]'>
                                                    {firstEntry.result}
                                                </p>
                                            )}
                                        </div>

                                        {/* 语种旗标（非 OCR） */}
                                        {group.type !== 'recognize' &&
                                            LanguageFlag[group.source] &&
                                            LanguageFlag[group.target] && (
                                                <div className='flex items-center gap-[5px] shrink-0'>
                                                    <span className={`fi fi-${LanguageFlag[group.source]}`} />
                                                    <span className='text-[0.75rem] opacity-50'>→</span>
                                                    <span className={`fi fi-${LanguageFlag[group.target]}`} />
                                                </div>
                                            )}

                                        {/* 多服务数量胶囊 */}
                                        {group.entries.length > 1 && (
                                            <span className='px-[8px] py-[2px] rounded-full text-[0.75rem] font-medium bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] shrink-0'>
                                                {t('config.history.results_count', { count: group.entries.length })}
                                            </span>
                                        )}

                                        <span className='text-[0.78rem] text-[var(--md-sys-color-on-surface-variant)] tabular-nums whitespace-nowrap shrink-0'>
                                            {formatDate(group.latestTimestamp)}
                                        </span>

                                        <span className='text-[var(--md-sys-color-on-surface-variant)] shrink-0'>
                                            {expanded ? (
                                                <MdExpandLess className='text-[20px]' />
                                            ) : (
                                                <MdExpandMore className='text-[20px]' />
                                            )}
                                        </span>
                                    </div>

                                    {/* 展开详情 */}
                                    {expanded && (
                                        <div className='border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)] px-[14px] py-[12px] flex flex-col gap-[10px] bg-[var(--md-sys-color-surface-container-low)]/60 dark:bg-[var(--md-sys-color-surface-container-low)]'>
                                            {/* 原文区块（仅翻译/截图翻译单独展示） */}
                                            {group.type !== 'recognize' && (
                                                <div className='rounded-[12px] p-[10px] bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)] border border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]'>
                                                    <div className='flex items-center justify-between mb-[4px]'>
                                                        <span className='text-[0.75rem] font-medium text-[var(--md-sys-color-on-surface-variant)]'>
                                                            {t('config.history.source_text')}
                                                        </span>
                                                        <div className='flex items-center gap-[2px]'>
                                                            <Tooltip content={t('translate.copy')}>
                                                                <Button
                                                                    isIconOnly
                                                                    size='sm'
                                                                    variant='light'
                                                                    className='m3-toolbar-btn'
                                                                    onPress={() => copyText(group.text)}
                                                                >
                                                                    <MdContentCopy className='text-[15px]' />
                                                                </Button>
                                                            </Tooltip>
                                                            <Tooltip content={t('config.history.delete_group')}>
                                                                <Button
                                                                    isIconOnly
                                                                    size='sm'
                                                                    variant='light'
                                                                    className='m3-toolbar-btn m3-close-btn'
                                                                    onPress={() =>
                                                                        deleteIds(group.entries.map((e) => e.id))
                                                                    }
                                                                >
                                                                    <MdDeleteOutline className='text-[16px]' />
                                                                </Button>
                                                            </Tooltip>
                                                        </div>
                                                    </div>
                                                    <p className='text-[0.9rem] whitespace-pre-wrap select-text leading-relaxed text-[var(--md-sys-color-on-surface)]'>
                                                        {group.text}
                                                    </p>
                                                </div>
                                            )}

                                            {/* 各服务结果列表 */}
                                            <div className='flex flex-col gap-[8px]'>
                                                {group.entries.map((entry) => {
                                                    const meta = resolveServiceMeta(entry);
                                                    return (
                                                        <div
                                                            key={entry.id}
                                                            className='rounded-[12px] p-[10px] bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)] border border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]'
                                                        >
                                                            <div className='flex items-center justify-between gap-[8px] mb-[6px]'>
                                                                <div className='flex items-center gap-[6px] min-w-0'>
                                                                    {meta.icon && (
                                                                        <img
                                                                            src={meta.icon}
                                                                            className='h-[17px] w-[17px] rounded-[4px] object-contain shrink-0'
                                                                            draggable={false}
                                                                        />
                                                                    )}
                                                                    <span className='text-[0.82rem] font-semibold text-[var(--md-sys-color-on-surface)] truncate'>
                                                                        {meta.label}
                                                                    </span>
                                                                    <span className='text-[0.75rem] text-[var(--md-sys-color-on-surface-variant)] tabular-nums shrink-0'>
                                                                        {formatDate(entry.timestamp)}
                                                                    </span>
                                                                </div>
                                                                <div className='flex items-center gap-[2px] shrink-0'>
                                                                    <Tooltip content={t('translate.copy')}>
                                                                        <Button
                                                                            isIconOnly
                                                                            size='sm'
                                                                            variant='light'
                                                                            className='m3-toolbar-btn'
                                                                            onPress={() => copyText(entry.result)}
                                                                        >
                                                                            <MdContentCopy className='text-[15px]' />
                                                                        </Button>
                                                                    </Tooltip>
                                                                    <Tooltip content={t('common.save')}>
                                                                        <Button
                                                                            isIconOnly
                                                                            size='sm'
                                                                            variant='light'
                                                                            className='m3-toolbar-btn'
                                                                            onPress={() => {
                                                                                setSelectItem(entry);
                                                                                onOpen();
                                                                            }}
                                                                        >
                                                                            <MdEdit className='text-[15px]' />
                                                                        </Button>
                                                                    </Tooltip>
                                                                    <Tooltip content={t('config.history.delete_item')}>
                                                                        <Button
                                                                            isIconOnly
                                                                            size='sm'
                                                                            variant='light'
                                                                            className='m3-toolbar-btn m3-close-btn'
                                                                            onPress={() => deleteIds([entry.id])}
                                                                        >
                                                                            <MdDeleteOutline className='text-[16px]' />
                                                                        </Button>
                                                                    </Tooltip>
                                                                </div>
                                                            </div>
                                                            <p className='text-[0.9rem] whitespace-pre-wrap select-text leading-relaxed text-[var(--md-sys-color-on-surface)]'>
                                                                {entry.result}
                                                            </p>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* 分页 */}
                {totalPages > 1 && (
                    <div className='flex justify-center pt-[4px]'>
                        <Pagination
                            showControls
                            isCompact
                            color='primary'
                            total={totalPages}
                            page={currentPage}
                            onChange={setPage}
                        />
                    </div>
                )}

                {/* 编辑与生词本收藏弹窗 */}
                <Modal
                    isOpen={isOpen}
                    onOpenChange={onOpenChange}
                    scrollBehavior='inside'
                >
                    <ModalContent className='max-h-[80vh]'>
                        {(onClose) =>
                            selectedItem && (
                                <>
                                    <ModalHeader>
                                        <div className='flex items-center gap-[8px]'>
                                            {resolveServiceMeta(selectedItem).icon && (
                                                <img
                                                    src={resolveServiceMeta(selectedItem).icon}
                                                    className='h-[22px] w-[22px] rounded-[4px] object-contain'
                                                    draggable={false}
                                                />
                                            )}
                                            <span>{resolveServiceMeta(selectedItem).label}</span>
                                        </div>
                                    </ModalHeader>
                                    <ModalBody>
                                        <Textarea
                                            label={t('config.history.source_text')}
                                            value={selectedItem.text}
                                            onChange={(e) => {
                                                setSelectItem({ ...selectedItem, text: e.target.value });
                                            }}
                                        />
                                        <Textarea
                                            label={t('config.history.result_text')}
                                            value={selectedItem.result}
                                            onChange={(e) => {
                                                setSelectItem({ ...selectedItem, result: e.target.value });
                                            }}
                                        />
                                    </ModalBody>
                                    <ModalFooter className='flex justify-between'>
                                        <Button
                                            className='m3-btn-filled px-[16px]'
                                            onPress={async () => {
                                                await updateData();
                                                onClose();
                                            }}
                                        >
                                            {t('common.save')}
                                        </Button>
                                        <ButtonGroup>
                                            {collectionServiceList &&
                                                collectionServiceList.map((instanceKey) => {
                                                    return (
                                                        <Button
                                                            key={instanceKey}
                                                            isIconOnly
                                                            variant='light'
                                                            onPress={async () => {
                                                                if (
                                                                    getServiceSouceType(instanceKey) ===
                                                                    ServiceSourceType.PLUGIN
                                                                ) {
                                                                    const pluginConfig =
                                                                        (await store.get(instanceKey)) ?? {};
                                                                    let [func, utils] = await invoke_plugin(
                                                                        'collection',
                                                                        getServiceName(instanceKey)
                                                                    );
                                                                    func(selectedItem.text, selectedItem.result, {
                                                                        config: pluginConfig,
                                                                        utils,
                                                                    }).then(
                                                                        (_) => {
                                                                            toast.success(
                                                                                t('translate.add_collection_success'),
                                                                                {
                                                                                    style: toastStyle,
                                                                                }
                                                                            );
                                                                        },
                                                                        (e) => {
                                                                            toast.error(e.toString(), {
                                                                                style: toastStyle,
                                                                            });
                                                                        }
                                                                    );
                                                                } else {
                                                                    const instanceConfig =
                                                                        (await store.get(instanceKey)) ?? {};
                                                                    builtinCollectionServices[
                                                                        getServiceName(instanceKey)
                                                                    ]
                                                                        .collection(
                                                                            selectedItem.text,
                                                                            selectedItem.result,
                                                                            {
                                                                                config: instanceConfig,
                                                                            }
                                                                        )
                                                                        .then(
                                                                            (_) => {
                                                                                toast.success(
                                                                                    t(
                                                                                        'translate.add_collection_success'
                                                                                    ),
                                                                                    {
                                                                                        style: toastStyle,
                                                                                    }
                                                                                );
                                                                            },
                                                                            (e) => {
                                                                                toast.error(e.toString(), {
                                                                                    style: toastStyle,
                                                                                });
                                                                            }
                                                                        );
                                                                }
                                                            }}
                                                        >
                                                            <img
                                                                src={
                                                                    getServiceSouceType(instanceKey) ===
                                                                    ServiceSourceType.PLUGIN
                                                                        ? pluginList['collection'][
                                                                              getServiceName(instanceKey)
                                                                          ].icon
                                                                        : builtinCollectionServices[
                                                                              getServiceName(instanceKey)
                                                                          ].info.icon
                                                                }
                                                                className='h-[22px] w-[22px]'
                                                            />
                                                        </Button>
                                                    );
                                                })}
                                        </ButtonGroup>
                                    </ModalFooter>
                                </>
                            )
                        }
                    </ModalContent>
                </Modal>
            </div>
        )
    );
}
