import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Textarea,
  addToast,
} from '@heroui/react';
import { Check, Copy, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { buildMailtoUrl } from '../lib/date';
import type { Meeting, Slot } from '../types';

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
  const { t } = useTranslation();
  const [linkCopied, setLinkCopied] = useState(false);
  const [textCopied, setTextCopied] = useState(false);

  const shareUrl = useMemo(() => {
    const base = window.location.href.split('#')[0];
    return `${base}#/meetings/${meeting.id}`;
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
      ? `\n${meeting.description.slice(0, 160)}${meeting.description.length > 160 ? '…' : ''}\n`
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
    }
  }, [isOpen, defaultBody]);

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
      classNames={{
        base: 'bg-surface border border-line rounded-none',
        header: 'border-b border-line/70',
        footer: 'border-t border-line/70',
      }}
    >
      <ModalContent>
        <ModalHeader className="font-display text-xl text-ink">
          {t('share.title')}
        </ModalHeader>
        <ModalBody className="py-5 space-y-5">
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
                  inputWrapper: 'bg-subtle/60 border-line rounded-none',
                }}
              />
              <Button
                color="primary"
                variant={linkCopied ? 'flat' : 'solid'}
                onPress={() => copyText(shareUrl, 'link')}
                startContent={
                  linkCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />
                }
                className="rounded-none shrink-0 font-medium"
              >
                {t('share.copyLink')}
              </Button>
            </div>
          </div>

          {/* Editable invite template */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-ink-secondary">
                {t('share.templateLabel')}
              </label>
              <Button
                size="sm"
                variant="light"
                onPress={() => copyText(templateText, 'text')}
                startContent={
                  textCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />
                }
                className="text-emerald-600 h-7 rounded-none font-medium"
              >
                {t('share.copyTemplate')}
              </Button>
            </div>
            <Textarea
              value={templateText}
              onValueChange={setTemplateText}
              minRows={6}
              maxRows={10}
              variant="bordered"
              classNames={{
                inputWrapper: 'bg-surface border-line hover:border-line-strong rounded-none',
              }}
            />
          </div>

          {/* Outlook button */}
          <div className="space-y-2 pt-1">
            <Button
              as="a"
              href={mailtoHref}
              color="primary"
              className="w-full rounded-none font-medium h-11"
              startContent={<Mail className="w-4 h-4" />}
            >
              {t('share.openOutlook')}
            </Button>
            <p className="text-xs text-ink-muted text-center">{t('share.outlookHint')}</p>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="flat" onPress={onClose} className="rounded-none">
            {t('detail.cancel')}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
