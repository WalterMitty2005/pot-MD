import { RxDragHandleHorizontal } from 'react-icons/rx';
import { Button, Switch, Tooltip } from '@nextui-org/react';
import { MdDeleteOutline, MdBolt, MdTouchApp } from 'react-icons/md';
import { useTranslation } from 'react-i18next';
import { BiSolidEdit } from 'react-icons/bi';
import React from 'react';

import * as builtinServices from '../../../../../../services/translate';
import { useConfig } from '../../../../../../hooks';
import {
    INSTANCE_NAME_CONFIG_KEY,
    ServiceSourceType,
    getDisplayInstanceName,
    getServiceName,
    getServiceSouceType,
} from '../../../../../../utils/service_instance';

export default function ServiceItem(props) {
    const { serviceInstanceKey, pluginList, deleteServiceInstance, setCurrentConfigKey, onConfigOpen, ...drag } =
        props;
    const { t } = useTranslation();
    const [serviceInstanceConfig, setServiceInstanceConfig] = useConfig(serviceInstanceKey, {});
    // 是否在翻译弹窗中自动调用该服务（关闭后需手动点击触发）
    const [autoTranslate, setAutoTranslate] = useConfig(`service_auto_translate@${serviceInstanceKey}`, true);

    const serviceSourceType = getServiceSouceType(serviceInstanceKey);
    const serviceName = getServiceName(serviceInstanceKey);
    const isAuto = autoTranslate !== false;

    return serviceSourceType === ServiceSourceType.PLUGIN && !(serviceName in pluginList) ? (
        <></>
    ) : (
        serviceInstanceConfig !== null && (
            <div className='rounded-[12px] border border-[var(--apple-control-border)] bg-[var(--apple-bg-cell)] px-[12px] py-[12px] flex items-center justify-between gap-[12px] transition-colors'>
                <div className='flex items-center gap-[10px] min-w-0'>
                    <div
                        {...drag}
                        className='text-[18px] text-[var(--apple-label-2)] opacity-65 hover:opacity-100 cursor-grab shrink-0 flex items-center'
                    >
                        <RxDragHandleHorizontal />
                    </div>

                    {serviceSourceType === ServiceSourceType.BUILDIN && (
                        <>
                            <img
                                src={`${builtinServices[serviceName].info.icon}`}
                                className='h-[24px] w-[24px] shrink-0'
                                draggable={false}
                            />
                            <h2 className='text-[0.9rem] font-medium text-[var(--apple-label)] truncate'>
                                {getDisplayInstanceName(serviceInstanceConfig[INSTANCE_NAME_CONFIG_KEY], () =>
                                    t(`services.translate.${serviceName}.title`)
                                )}
                            </h2>
                        </>
                    )}
                    {serviceSourceType === ServiceSourceType.PLUGIN && (
                        <>
                            <img
                                src={pluginList[serviceName].icon}
                                className='h-[24px] w-[24px] shrink-0'
                                draggable={false}
                            />
                            <h2 className='text-[0.9rem] font-medium text-[var(--apple-label)] truncate'>
                                {getDisplayInstanceName(
                                    serviceInstanceConfig[INSTANCE_NAME_CONFIG_KEY],
                                    () => pluginList[serviceName].display
                                ) + `[${t('common.plugin')}]`}
                            </h2>
                        </>
                    )}
                </div>

                <div className='flex items-center gap-[8px] shrink-0'>
                    <Tooltip
                        content={t('config.service.auto_translate_tooltip')}
                        placement='top'
                        offset={14}
                    >
                        <button
                            type='button'
                            role='switch'
                            aria-checked={isAuto}
                            onClick={() => setAutoTranslate(!isAuto)}
                            className={`h-[28px] px-[10px] rounded-[8px] inline-flex items-center gap-[4px] text-[0.78rem] leading-none transition-all duration-150 cursor-pointer active:scale-95 ${
                                isAuto
                                    ? 'bg-[var(--apple-accent-tint)] text-[var(--apple-accent-text)] font-semibold hover:opacity-90'
                                    : 'bg-[var(--apple-fill-2)] text-[var(--apple-label-2)] font-medium hover:bg-[var(--apple-fill)] hover:text-[var(--apple-label)]'
                            }`}
                        >
                            {isAuto ? (
                                <MdBolt className='text-[15px] shrink-0 -ml-[2px]' />
                            ) : (
                                <MdTouchApp className='text-[14px] shrink-0 -ml-[1px]' />
                            )}
                            <span>
                                {isAuto
                                    ? t('config.service.auto_translate_on')
                                    : t('config.service.auto_translate_off')}
                            </span>
                        </button>
                    </Tooltip>

                    <Tooltip
                        content={t('config.service.display_tooltip')}
                        placement='top'
                        offset={14}
                    >
                        <span className='inline-flex items-center h-[28px]'>
                            <Switch
                                size='sm'
                                color='success'
                                isSelected={serviceInstanceConfig['enable'] ?? true}
                                onValueChange={(v) => {
                                    setServiceInstanceConfig({ ...serviceInstanceConfig, enable: v });
                                }}
                            />
                        </span>
                    </Tooltip>

                    <Button
                        isIconOnly
                        size='sm'
                        variant='light'
                        className='m3-icon-btn'
                        onPress={() => {
                            setCurrentConfigKey(serviceInstanceKey);
                            onConfigOpen();
                        }}
                    >
                        <BiSolidEdit className='text-[18px]' />
                    </Button>

                    <Button
                        isIconOnly
                        size='sm'
                        variant='light'
                        className='m3-icon-btn m3-close-btn text-[var(--apple-red)]'
                        onPress={() => {
                            deleteServiceInstance(serviceInstanceKey);
                        }}
                    >
                        <MdDeleteOutline className='text-[19px]' />
                    </Button>
                </div>
            </div>
        )
    );
}
