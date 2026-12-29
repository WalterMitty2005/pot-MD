import { Card, CardBody, Button, Skeleton } from '@nextui-org/react';
import { fetch, ResponseType } from '@tauri-apps/api/http';
import React, { useEffect, useState } from 'react';
import { appWindow } from '@tauri-apps/api/window';
import { getVersion } from '@tauri-apps/api/app';
import { open } from '@tauri-apps/api/shell';
import toast, { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { MdClose, MdSystemUpdateAlt, MdOpenInNew } from 'react-icons/md';

import Markdown from '../Translate/components/TargetArea/Markdown';
import { useConfig, useToastStyle } from '../../hooks';
import { osType } from '../../utils/env';

const REPO = 'WalterMitty2005/pot-MD';
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases`;
const RELEASES_ATOM = `https://github.com/${REPO}/releases.atom`;
const RELEASES_PAGE = `https://github.com/${REPO}/releases`;

function parseVersion(v) {
    return String(v || '')
        .replace(/^v/i, '')
        .split(/[.\-+_]/)
        .filter((s) => /^\d+$/.test(s))
        .map((s) => parseInt(s, 10));
}

function isNewer(latest, current) {
    const a = parseVersion(latest);
    const b = parseVersion(current);
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
        const x = a[i] ?? 0;
        const y = b[i] ?? 0;
        if (x !== y) return x > y;
    }
    const norm = (s) => String(s || '').replace(/^v/i, '');
    return norm(latest) !== norm(current);
}

/**
 * 解析 GitHub releases.atom XML（免 API 60 次/小时限流）
 */
function parseLatestFromAtom(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const entry = doc.querySelector('entry');
    if (!entry) return null;

    const linkHref = entry.querySelector('link')?.getAttribute('href') || '';
    const tagMatch = linkHref.match(/\/releases\/tag\/([^/?#]+)/);
    const tag = (tagMatch ? decodeURIComponent(tagMatch[1]) : entry.querySelector('title')?.textContent || '').trim();
    if (!tag) return null;

    const verNum = tag.replace(/^v/i, '');
    const setupUrl = `https://github.com/${REPO}/releases/download/${encodeURIComponent(tag)}/pot-MD_${verNum}_x64-setup.exe`;
    const htmlContent = entry.querySelector('content')?.textContent || '';

    return {
        tag,
        downloadUrl: setupUrl,
        releasePageUrl: linkHref || RELEASES_PAGE,
        notesHtml: htmlContent,
        notesMarkdown: '',
    };
}

export default function Updater() {
    const [appFontSize] = useConfig('app_font_size', 16);
    const [currentVersion, setCurrentVersion] = useState('');
    const [bodyMarkdown, setBodyMarkdown] = useState('');
    const [bodyHtml, setBodyHtml] = useState('');
    const [loading, setLoading] = useState(true);
    const [latest, setLatest] = useState('');
    const [downloadUrl, setDownloadUrl] = useState('');
    const [releasePageUrl, setReleasePageUrl] = useState(RELEASES_PAGE);
    const { t } = useTranslation();
    const toastStyle = useToastStyle();

    useEffect(() => {
        if (appWindow.label === 'updater') {
            appWindow.show();
        }
        let cancelled = false;

        const fetchLatestRelease = async () => {
            // 主通道：GitHub Releases REST API
            try {
                const res = await fetch(RELEASES_API, {
                    method: 'GET',
                    headers: {
                        Accept: 'application/vnd.github+json',
                        'User-Agent': 'pot-MD',
                    },
                });
                if (res.ok && Array.isArray(res.data)) {
                    const release =
                        res.data.find((r) => !r.draft && !r.prerelease) || res.data.find((r) => !r.draft) || null;
                    if (release) {
                        const tag = release.tag_name || release.name || '';
                        const asset = (release.assets || []).find((a) => /x64-setup\.exe$/i.test(a.name || ''));
                        return {
                            tag,
                            downloadUrl: asset?.browser_download_url || release.html_url || RELEASES_PAGE,
                            releasePageUrl: release.html_url || RELEASES_PAGE,
                            notesMarkdown: release.body || '',
                            notesHtml: '',
                        };
                    }
                }
            } catch {
                // 失败或限流时静默进入 Atom 备用通道
            }

            // 备用通道：GitHub Releases Atom Feed（免 API 限流，不惧代理共享 IP 403）
            const atomRes = await fetch(RELEASES_ATOM, {
                method: 'GET',
                responseType: ResponseType.Text,
                headers: {
                    Accept: 'application/atom+xml, application/xml, text/xml',
                    'User-Agent': 'pot-MD',
                },
            });
            if (!atomRes.ok) {
                throw new Error(`GitHub ${atomRes.status}`);
            }
            const parsed = parseLatestFromAtom(typeof atomRes.data === 'string' ? atomRes.data : '');
            if (!parsed) {
                throw new Error(t('updater.no_release'));
            }
            return parsed;
        };

        (async () => {
            try {
                const ver = await getVersion();
                if (cancelled) return;
                setCurrentVersion(ver);

                const info = await fetchLatestRelease();
                if (cancelled) return;

                setLatest(info.tag);
                setDownloadUrl(info.downloadUrl);
                setReleasePageUrl(info.releasePageUrl);

                const newer = isNewer(info.tag, ver);
                if (info.notesHtml) {
                    setBodyHtml(info.notesHtml);
                    setBodyMarkdown(newer ? '' : t('updater.latest'));
                } else if (newer) {
                    setBodyMarkdown(info.notesMarkdown || t('updater.no_notes'));
                } else {
                    setBodyMarkdown(`${t('updater.latest')}\n\n${info.notesMarkdown}`);
                }
            } catch (e) {
                if (cancelled) return;
                setBodyMarkdown(`### ${t('updater.failed')}\n\n\`${e.toString()}\``);
                toast.error(e.toString(), { style: toastStyle });
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const hasUpdate = latest !== '' && currentVersion !== '' && isNewer(latest, currentVersion);
    const popupFontSize = (Number(appFontSize) || 16) + 1;

    return (
        <div className='m3-window-shell'>
            <Toaster />
            <div
                className={`m3-top-bar ${osType === 'Darwin' ? 'justify-end' : ''}`}
                data-tauri-drag-region='true'
            >
                {osType !== 'Darwin' && (
                    <div
                        className='flex items-center gap-[8px] pointer-events-none'
                        data-tauri-drag-region='true'
                    >
                        <span
                            className='w-[24px] h-[24px] rounded-[6px] flex items-center justify-center shrink-0 text-white shadow-[0_1px_2px_rgba(0,0,0,0.14)]'
                            style={{ backgroundColor: '#007aff' }}
                        >
                            <MdSystemUpdateAlt className='text-[14px]' />
                        </span>
                        <span className='m3-top-title'>{t('updater.title')}</span>
                    </div>
                )}

                <div
                    className='flex-1 h-full'
                    data-tauri-drag-region='true'
                />

                {osType !== 'Darwin' && (
                    <Button
                        isIconOnly
                        size='sm'
                        variant='light'
                        disableAnimation
                        className='m3-icon-btn m3-close-btn'
                        onPress={() => void appWindow.close()}
                    >
                        <MdClose className='text-[18px]' />
                    </Button>
                )}
            </div>

            <div className='flex-1 min-h-0 flex flex-col gap-[16px] px-[20px] py-[16px]'>
                {/* 版本状态胶囊 */}
                <div className='flex items-center justify-center gap-[8px] flex-wrap'>
                    <span className='px-[12px] py-[4px] rounded-full text-[0.85rem] font-medium bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]'>
                        {t('updater.current_version')}: {currentVersion || '…'}
                    </span>
                    <span
                        className={`px-[12px] py-[4px] rounded-full text-[0.85rem] font-semibold ${
                            hasUpdate
                                ? 'bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]'
                                : 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                        }`}
                    >
                        {t('updater.latest_version')}: {latest || (loading ? '…' : '-')}
                    </span>
                </div>

                {/* 更新说明卡片 */}
                <Card
                    shadow='none'
                    className='m3-card flex-1 min-h-0 overflow-hidden'
                >
                    <CardBody className='bg-transparent p-[16px] overflow-y-auto select-text'>
                        {loading ? (
                            <div className='space-y-3'>
                                <Skeleton className='w-3/5 rounded-lg'>
                                    <div className='h-3 w-3/5 rounded-lg bg-default-200'></div>
                                </Skeleton>
                                <Skeleton className='w-4/5 rounded-lg'>
                                    <div className='h-3 w-4/5 rounded-lg bg-default-200'></div>
                                </Skeleton>
                                <Skeleton className='w-2/5 rounded-lg'>
                                    <div className='h-3 w-2/5 rounded-lg bg-default-300'></div>
                                </Skeleton>
                            </div>
                        ) : (
                            <div className='flex flex-col gap-[8px]'>
                                {bodyMarkdown && (
                                    <Markdown
                                        text={bodyMarkdown}
                                        fontSize={popupFontSize}
                                    />
                                )}
                                {bodyHtml && (
                                    <div
                                        className='pot-markdown-body select-text'
                                        style={{ fontSize: `${popupFontSize}px` }}
                                        dangerouslySetInnerHTML={{ __html: bodyHtml }}
                                    />
                                )}
                            </div>
                        )}
                    </CardBody>
                </Card>

                {/* 底部操作栏（4px 网格：gap 8px、按钮高度 36px） */}
                <div className='flex items-center justify-end gap-[8px] shrink-0'>
                    <Button
                        size='sm'
                        variant='flat'
                        className='m3-btn-tonal h-[36px] px-[16px] text-[0.875rem] font-medium'
                        onPress={() => void appWindow.close()}
                    >
                        {t('updater.cancel')}
                    </Button>
                    <Button
                        size='sm'
                        className='m3-btn-filled h-[36px] px-[20px] text-[0.875rem] font-medium'
                        isDisabled={loading}
                        startContent={<MdOpenInNew className='text-[16px]' />}
                        onPress={() => {
                            void open(hasUpdate ? downloadUrl || releasePageUrl : releasePageUrl);
                        }}
                    >
                        {hasUpdate ? t('updater.download') : t('updater.open_release')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
