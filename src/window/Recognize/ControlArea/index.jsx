import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Button } from '@nextui-org/react';
import { atom, useAtom, useSetAtom, useAtomValue } from 'jotai';
import { fetch, Body } from '@tauri-apps/api/http';
import { useTranslation } from 'react-i18next';
import { HiTranslate } from 'react-icons/hi';
import { GiCycle } from 'react-icons/gi';
import { MdExpandMore } from 'react-icons/md';
import React, { useEffect } from 'react';
import { nanoid } from 'nanoid';
import * as builtinService from '../../../services/recognize';
import { languageList } from '../../../utils/language';
import { useConfig } from '../../../hooks';
import { textAtom } from '../TextArea';
import { pluginListAtom } from '..';
import { osType } from '../../../utils/env';
import {
    ServiceSourceType,
    getServiceSouceType,
    getServiceName,
    INSTANCE_NAME_CONFIG_KEY,
    getDisplayInstanceName,
} from '../../../utils/service_instance';

export const currentServiceInstanceKeyAtom = atom();
export const languageAtom = atom();
export const recognizeFlagAtom = atom();

export default function ControlArea(props) {
    const { serviceInstanceConfigMap, serviceInstanceList } = props;
    const pluginList = useAtomValue(pluginListAtom);
    const [recognizeLanguage] = useConfig('recognize_language', 'auto');
    const [serverPort] = useConfig('server_port', 60828);
    const setRecognizeFlag = useSetAtom(recognizeFlagAtom);
    const [currentServiceInstanceKey, setCurrentServiceInstanceKey] = useAtom(currentServiceInstanceKeyAtom);
    const [language, setLanguage] = useAtom(languageAtom);
    const text = useAtomValue(textAtom);
    const { t } = useTranslation();

    function getInstanceName(instanceKey, serviceNameSupplier) {
        const instanceConfig = serviceInstanceConfigMap[instanceKey] ?? {};
        return getDisplayInstanceName(instanceConfig[INSTANCE_NAME_CONFIG_KEY], serviceNameSupplier);
    }

    useEffect(() => {
        if (serviceInstanceList) {
            setCurrentServiceInstanceKey(serviceInstanceList[0]);
        }
        if (recognizeLanguage) {
            setLanguage(recognizeLanguage);
        }
    }, [serviceInstanceList, recognizeLanguage]);

    return (
        <div className='m3-surface-bar h-[52px] px-[10px] flex items-center justify-between gap-[8px]'>
            <div className='flex items-center gap-[8px] min-w-0'>
                {currentServiceInstanceKey && (
                    <Dropdown>
                        <DropdownTrigger>
                            <Button
                                variant='flat'
                                size='sm'
                                className='m3-btn-surface min-h-[2.25rem] h-auto py-[4px] px-[12px] gap-[6px] text-[0.85rem] font-medium'
                                startContent={
                                    <img
                                        className='h-[17px] w-[17px] rounded-[4px] object-contain shrink-0'
                                        src={
                                            getServiceSouceType(currentServiceInstanceKey) === ServiceSourceType.PLUGIN
                                                ? pluginList[getServiceName(currentServiceInstanceKey)].icon
                                                : builtinService[getServiceName(currentServiceInstanceKey)].info.icon ===
                                                    'system'
                                                  ? `logo/${osType}.svg`
                                                  : builtinService[getServiceName(currentServiceInstanceKey)].info.icon
                                        }
                                    />
                                }
                                endContent={<MdExpandMore className='text-[16px] opacity-75 shrink-0' />}
                            >
                                {getServiceSouceType(currentServiceInstanceKey) === ServiceSourceType.PLUGIN
                                    ? getInstanceName(
                                          currentServiceInstanceKey,
                                          () => pluginList[getServiceName(currentServiceInstanceKey)].display
                                      )
                                    : getInstanceName(currentServiceInstanceKey, () =>
                                          t(`services.recognize.${currentServiceInstanceKey}.title`)
                                      )}
                            </Button>
                        </DropdownTrigger>
                        <DropdownMenu
                            aria-label='service name'
                            className='max-h-[70vh] overflow-y-auto'
                            onAction={(key) => {
                                setCurrentServiceInstanceKey(key);
                            }}
                        >
                            {serviceInstanceList.map((instanceKey) => {
                                return (
                                    <DropdownItem
                                        key={instanceKey}
                                        startContent={
                                            <img
                                                className='h-[17px] w-[17px] rounded-[4px] object-contain my-auto'
                                                src={
                                                    getServiceSouceType(instanceKey) === ServiceSourceType.PLUGIN
                                                        ? pluginList[getServiceName(instanceKey)].icon
                                                        : builtinService[getServiceName(instanceKey)].info.icon === 'system'
                                                          ? `logo/${osType}.svg`
                                                          : builtinService[getServiceName(instanceKey)].info.icon
                                                }
                                            />
                                        }
                                    >
                                        {getServiceSouceType(instanceKey) === ServiceSourceType.PLUGIN
                                            ? getInstanceName(
                                                  instanceKey,
                                                  () => pluginList[getServiceName(instanceKey)].display
                                              )
                                            : getInstanceName(instanceKey, () =>
                                                  t(`services.recognize.${instanceKey}.title`)
                                              )}
                                    </DropdownItem>
                                );
                            })}
                        </DropdownMenu>
                    </Dropdown>
                )}
                {language && (
                    <Dropdown>
                        <DropdownTrigger>
                            <Button
                                variant='flat'
                                size='sm'
                                className='m3-btn-surface min-h-[2.25rem] h-auto py-[4px] px-[12px] gap-[4px] text-[0.85rem] font-medium'
                                endContent={<MdExpandMore className='text-[16px] opacity-75 shrink-0' />}
                            >
                                {t(`languages.${language}`)}
                            </Button>
                        </DropdownTrigger>
                        <DropdownMenu
                            aria-label='language'
                            className='max-h-[70vh] overflow-y-auto'
                            onAction={(key) => {
                                setLanguage(key);
                            }}
                        >
                            <DropdownItem key='auto'>{t('languages.auto')}</DropdownItem>
                            {languageList.map((name) => {
                                return <DropdownItem key={name}>{t(`languages.${name}`)}</DropdownItem>;
                            })}
                        </DropdownMenu>
                    </Dropdown>
                )}
            </div>

            <div className='flex items-center gap-[8px] shrink-0'>
                <Button
                    variant='flat'
                    size='sm'
                    className='m3-btn-tonal min-h-[2.25rem] h-auto py-[4px] px-[14px] text-[0.85rem] font-medium'
                    startContent={<GiCycle className='text-[15px]' />}
                    onPress={() => {
                        setRecognizeFlag(nanoid());
                    }}
                >
                    {t('recognize.recognize')}
                </Button>
                <Button
                    size='sm'
                    className='m3-btn-filled min-h-[2.25rem] h-auto py-[4px] px-[16px] text-[0.85rem] font-medium'
                    startContent={<HiTranslate className='text-[16px]' />}
                    isDisabled={!text}
                    onPress={async () => {
                        if (text) {
                            void fetch(`http://127.0.0.1:${serverPort}/translate`, {
                                method: 'POST',
                                body: Body.text(text),
                                responseType: 2,
                            });
                        }
                    }}
                >
                    {t('recognize.translate')}
                </Button>
            </div>
        </div>
    );
}
