import React, { useEffect, useMemo, useState } from 'react';
import {
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Skeleton,
  Tab,
  Tabs,
  Textarea,
  addToast,
} from '@heroui/react';
import { Check, Copy, Download, Image as ImageIcon, Link2, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { buildMailtoUrl } from '../lib/date';
import { generateSharePosterDataUrl } from '../lib/sharePoster';
import type { Meeting, Slot } from '../types';
import { AppButton } from './AppButton';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: Meeting;
  slots: Slot[];
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  meeting,
  slots,
}) => {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<'link' | 'poster'>('link');
  const [linkCopied, setLinkCopied] = useState(false);
  const [textCopied, setTextCopied] = useState(false);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [posterLoading, setPosterLoading] = useState(false);
  const [imageCopied, setImageCopied] = useState(false);

  const shareUrl = useMemo(() => {
    const basePath = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;
    return `${window.location.origin}${basePath}meetings/${meeting.id}`;
  }, [meeting.id]);

  const dateRange = useMemo(() => {
    const unique = Array.from(new Set(slots.map((s) => s.date))).sort();
    if (unique.length === 0) return '-';
    if (unique.length === 1) return unique[0];
    return `${unique[0]} ~ ${unique[unique.length - 1]}`;
  }, [slots]);

  const defaultSubject = useMemo(
    () => t('share.defaultSubject', { title: meeting.title }),
    [t, meeting.title]
  );

  const defaultBody = useMemo(() => {
    const desc = meeting.description
      ? `\n${meeting.description}\n`
      : t('share.noDesc');
    return t('share.defaultBody', {
      title: meeting.title,
      desc,
      dateRange,
      url: shareUrl,
    });
  }, [t, meeting.title, meeting.description, dateRange, shareUrl]);

  const [templateText, setTemplateText] = useState(defaultBody);

  useEffect(() => {
    if (isOpen) {
      setTemplateText(defaultBody);
      setLinkCopied(false);
      setTextCopied(false);
      setImageCopied(false);
    }
  }, [isOpen, defaultBody]);

  // Generate mobile poster on demand when the Poster tab is active (and regenerate on language/data change)
  useEffect(() => {
    if (!isOpen || activeTab !== 'poster') return;
    let cancelled = false;
    setPosterLoading(true);

    generateSharePosterDataUrl({
      title: meeting.title,
      description: meeting.description,
      visibilityLabel:
        meeting.visibility === 'public'
          ? t('detail.publicBadge')
          : t('detail.privateBadge'),
      isPublic: meeting.visibility === 'public',
      hostName: meeting.creator.display_name,
      hostLabel: t('share.posterHostLabel'),
      dateRange,
      dateRangeLabel: t('share.posterDatesLabel'),
      slotsSummary: t('browse.slotsCount', { count: slots.length }),
      shareUrl,
      appName: t('app.name'),
      slogan: t('share.posterSlogan'),
      scanHint: t('share.posterScanHint'),
      timezoneLabel: 'GMT+8',
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setPosterUrl(dataUrl);
          setPosterLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPosterLoading(false);
          addToast({ title: t('errors.GENERIC'), color: 'danger' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    activeTab,
    meeting.title,
    meeting.description,
    meeting.visibility,
    meeting.creator.display_name,
    dateRange,
    slots.length,
    shareUrl,
    i18n.language,
    t,
  ]);

  const copyText = async (value: string, type: 'link' | 'text') => {
    try {
      await navigator.clipboard.writeText(value);
      if (type === 'link') {
        setLinkCopied(true);
        addToast({ title: t('share.linkCopied'), color: 'success' });
        setTimeout(() => setLinkCopied(false), 2000);
      } else {
        setTextCopied(true);
        addToast({ title: t('share.templateCopied'), color: 'success' });
        setTimeout(() => setTextCopied(false), 2000);
      }
    } catch {
      addToast({ title: t('errors.GENERIC'), color: 'danger' });
    }
  };

  const handleDownloadPoster = () => {
    if (!posterUrl) return;
    const safeTitle = meeting.title
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .slice(0, 40);
    const link = document.createElement('a');
    link.href = posterUrl;
    link.download = `2Meet-${safeTitle || meeting.id.slice(0, 8)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast({ title: t('share.posterDownloaded'), color: 'success' });
  };

  const handleCopyPoster = async () => {
    if (!posterUrl) return;
    try {
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        addToast({ title: t('share.posterCopyUnsupported'), color: 'warning' });
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setImageCopied(true);
      addToast({ title: t('share.posterCopied'), color: 'success' });
      setTimeout(() => setImageCopied(false), 2000);
    } catch {
      addToast({ title: t('share.posterCopyUnsupported'), color: 'warning' });
    }
  };

  const mailtoHref = useMemo(
    () => buildMailtoUrl(defaultSubject, templateText),
    [defaultSubject, templateText]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      placement="center"
      scrollBehavior="inside"
      classNames={{
        base: 'bg-surface border border-line rounded-[14px] shadow-card',
        header: 'border-b border-line',
        footer: 'border-t border-line',
      }}
    >
      <ModalContent>
        <ModalHeader className="font-display text-xl text-ink">
          {t('share.title')}
        </ModalHeader>
        <ModalBody className="py-5 space-y-5">
          <Tabs
            selectedKey={activeTab}
            onSelectionChange={(k) => setActiveTab(k as 'link' | 'poster')}
            fullWidth
            radius="md"
            classNames={{
              tabList: 'bg-subtle p-1 border border-line',
              cursor: 'bg-surface border border-line shadow-none rounded-[10px]',
            }}
          >
            <Tab
              key="link"
              title={
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  {t('share.tabLink')}
                </span>
              }
            />
            <Tab
              key="poster"
              title={
                <span className="inline-flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  {t('share.tabPoster')}
                </span>
              }
            />
          </Tabs>

          {activeTab === 'link' ? (
            <div className="space-y-5">
              {/* Copy link */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-ink-secondary">
                  {t('share.linkLabel')}
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={shareUrl}
                    variant="bordered"
                    classNames={{
                      inputWrapper: 'bg-subtle/60 border-line rounded-[10px]',
                    }}
                  />
                  <AppButton
                    intent={linkCopied ? 'secondary' : 'primary'}
                    size="md"
                    onPress={() => copyText(shareUrl, 'link')}
                    startContent={
                      linkCopied ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )
                    }
                    className="shrink-0"
                  >
                    {t('share.copyLink')}
                  </AppButton>
                </div>
              </div>

              {/* Editable invite template */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-ink-secondary">
                    {t('share.templateLabel')}
                  </label>
                  <AppButton
                    intent="ghost"
                    size="sm"
                    onPress={() => copyText(templateText, 'text')}
                    startContent={
                      textCopied ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )
                    }
                  >
                    {t('share.copyTemplate')}
                  </AppButton>
                </div>
                <Textarea
                  value={templateText}
                  onValueChange={setTemplateText}
                  minRows={6}
                  maxRows={10}
                  variant="bordered"
                  classNames={{
                    inputWrapper:
                      'bg-surface border-line hover:border-line-strong rounded-[10px]',
                  }}
                />
              </div>

              {/* Outlook button */}
              <div className="space-y-2 pt-1">
                <AppButton
                  as="a"
                  href={mailtoHref}
                  intent="primary"
                  size="lg"
                  className="w-full"
                  startContent={<Mail className="w-4 h-4" />}
                >
                  {t('share.openOutlook')}
                </AppButton>
                <p className="text-xs text-ink-muted text-center">
                  {t('share.outlookHint')}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-[12px] border border-line bg-subtle/40 p-3 flex justify-center max-h-[420px] overflow-y-auto">
                {posterLoading || !posterUrl ? (
                  <Skeleton className="w-full max-w-[340px] h-[380px] rounded-[12px]" />
                ) : (
                  <img
                    src={posterUrl}
                    alt={meeting.title}
                    className="w-full max-w-[360px] h-auto rounded-[10px] shadow-card self-start"
                  />
                )}
              </div>

              <p className="text-xs text-ink-muted text-center">
                {t('share.posterHint')}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <AppButton
                  intent="secondary"
                  size="md"
                  isDisabled={!posterUrl || posterLoading}
                  onPress={handleCopyPoster}
                  startContent={
                    imageCopied ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )
                  }
                >
                  {t('share.copyPoster')}
                </AppButton>
                <AppButton
                  intent="primary"
                  size="md"
                  isDisabled={!posterUrl || posterLoading}
                  onPress={handleDownloadPoster}
                  startContent={<Download className="w-4 h-4" />}
                >
                  {t('share.downloadPoster')}
                </AppButton>
              </div>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <AppButton intent="secondary" size="md" onPress={onClose}>
            {t('detail.cancel')}
          </AppButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
